import { prisma } from "./db";
import { feeStatus } from "./domain";
import { ServiceError } from "./errors";
import { getSettings } from "./settings";
import type { StudentUpdateInput } from "./validation";

export async function listStudents({ q, classId }: { q?: string; classId?: string }) {
  const { currentTerm } = await getSettings();
  const term = q?.trim();
  const students = await prisma.student.findMany({
    where: {
      ...(classId ? { classId } : {}),
      ...(term
        ? {
            OR: [
              { firstName: { contains: term, mode: "insensitive" } },
              { lastName: { contains: term, mode: "insensitive" } },
              { otherNames: { contains: term, mode: "insensitive" } },
              { admissionNumber: { contains: term, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: [{ lastName: "asc" }, { firstName: "asc" }],
    include: {
      class: { select: { name: true, feePerTerm: true } },
      payments: { where: { term: currentTerm }, select: { amount: true, term: true, voidedAt: true } },
    },
  });
  return students.map(({ payments, ...s }) => ({
    ...s,
    fee: feeStatus(payments, currentTerm, s.class.feePerTerm),
  }));
}

export function getStudent(id: string) {
  return prisma.student.findUnique({
    where: { id },
    include: {
      class: true,
      contacts: { orderBy: { name: "asc" } },
      application: { select: { id: true, reference: true } },
      payments: {
        orderBy: [{ datePaid: "desc" }, { createdAt: "desc" }],
        include: { recordedBy: { select: { name: true } } },
      },
      items: {
        orderBy: [{ dateGiven: "desc" }, { createdAt: "desc" }],
        include: { itemType: { select: { name: true } }, recordedBy: { select: { name: true } } },
      },
    },
  });
}

export async function updateStudent(id: string, input: StudentUpdateInput): Promise<void> {
  const { contacts, ...fields } = input;
  if (!(await prisma.student.findUnique({ where: { id }, select: { id: true } }))) {
    throw new ServiceError("Student not found");
  }
  const cls = await prisma.schoolClass.findUnique({ where: { id: input.classId } });
  if (!cls) throw new ServiceError("Choose a valid class");
  await prisma.$transaction([
    prisma.emergencyContact.deleteMany({ where: { studentId: id } }),
    prisma.student.update({
      where: { id },
      data: {
        ...fields,
        // Optional fields left blank are cleared, not kept.
        otherNames: fields.otherNames ?? null,
        allergies: fields.allergies ?? null,
        conditions: fields.conditions ?? null,
        medications: fields.medications ?? null,
        doctorName: fields.doctorName ?? null,
        doctorPhone: fields.doctorPhone ?? null,
        contacts: {
          create: contacts.map((c) => ({ name: c.name, relationship: c.relationship, phone: c.phone, email: c.email ?? null })),
        },
      },
    }),
  ]);
}

export async function getDashboardCounts(): Promise<{ pendingApplications: number; students: number; unpaidThisTerm: number }> {
  const [pendingApplications, students] = await Promise.all([
    prisma.application.count({ where: { status: "PENDING" } }),
    listStudents({}),
  ]);
  return {
    pendingApplications,
    students: students.length,
    unpaidThisTerm: students.filter((s) => s.fee.status === "UNPAID").length,
  };
}
