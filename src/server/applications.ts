import { formatReference } from "./domain";
import { prisma } from "./db";
import { isUniqueViolation, ServiceError } from "./errors";
import type { ApplicationInput } from "./validation";

async function withUniqueRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await fn();
    } catch (e) {
      if (!isUniqueViolation(e) || i >= attempts) throw e;
    }
  }
}

export function createApplication(input: ApplicationInput, birthCertificateId: string): Promise<{ reference: string }> {
  const { contacts, ...fields } = input;
  return withUniqueRetry(() =>
    prisma.$transaction(async (tx) => {
      const cls = await tx.schoolClass.findUnique({ where: { id: input.requestedClassId } });
      if (!cls || !cls.active) throw new ServiceError("That class is not open for applications");

      const year = new Date().getFullYear();
      const count = await tx.application.count({ where: { reference: { startsWith: `APP-${year}-` } } });
      const reference = formatReference("APP", year, count + 1);

      await tx.application.create({
        data: { ...fields, reference, birthCertificateId, contacts: { create: contacts } },
      });
      return { reference };
    }),
  );
}

export type ApplicationStatus = "PENDING" | "APPROVED" | "REJECTED";

export function listApplications(status?: ApplicationStatus) {
  return prisma.application.findMany({
    where: status ? { status } : {},
    orderBy: [{ createdAt: "desc" }, { reference: "desc" }],
    include: { requestedClass: { select: { name: true } } },
  });
}

export function getApplication(id: string) {
  return prisma.application.findUnique({
    where: { id },
    include: {
      contacts: true,
      requestedClass: true,
      reviewedBy: { select: { name: true } },
      student: { select: { id: true, admissionNumber: true } },
    },
  });
}

const ALREADY_REVIEWED = "Application already reviewed";

export function approveApplication(
  id: string,
  classId: string,
  adminId: string,
): Promise<{ studentId: string; admissionNumber: string }> {
  return withUniqueRetry(() =>
    prisma.$transaction(async (tx) => {
      const cls = await tx.schoolClass.findUnique({ where: { id: classId } });
      if (!cls || !cls.active) throw new ServiceError("Choose an open class for this student");

      // Claim the application atomically: only one reviewer can move it out of PENDING.
      const claimed = await tx.application.updateMany({
        where: { id, status: "PENDING" },
        data: { status: "APPROVED", reviewedById: adminId, reviewedAt: new Date() },
      });
      if (claimed.count === 0) throw new ServiceError(ALREADY_REVIEWED);

      const app = await tx.application.findUniqueOrThrow({ where: { id }, include: { contacts: true } });
      const year = new Date().getFullYear();
      const count = await tx.student.count({ where: { admissionNumber: { startsWith: `STU-${year}-` } } });
      const admissionNumber = formatReference("STU", year, count + 1);

      const student = await tx.student.create({
        data: {
          admissionNumber,
          firstName: app.firstName,
          lastName: app.lastName,
          otherNames: app.otherNames,
          dateOfBirth: app.dateOfBirth,
          gender: app.gender,
          classId,
          birthCertificateId: app.birthCertificateId,
          allergies: app.allergies,
          conditions: app.conditions,
          medications: app.medications,
          doctorName: app.doctorName,
          doctorPhone: app.doctorPhone,
          applicationId: app.id,
          contacts: {
            create: app.contacts.map(({ name, relationship, phone, email }) => ({ name, relationship, phone, email })),
          },
        },
      });
      return { studentId: student.id, admissionNumber };
    }),
  );
}

export async function rejectApplication(id: string, reason: string, adminId: string): Promise<void> {
  const res = await prisma.application.updateMany({
    where: { id, status: "PENDING" },
    data: { status: "REJECTED", rejectionReason: reason, reviewedById: adminId, reviewedAt: new Date() },
  });
  if (res.count === 0) throw new ServiceError(ALREADY_REVIEWED);
}
