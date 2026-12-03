import { prisma } from "./db";
import { type FeeStatus, feeStatus } from "./domain";
import { ServiceError } from "./errors";
import { getSettings } from "./settings";
import type { ItemInput, PaymentInput } from "./validation";

async function assertStudent(studentId: string) {
  const s = await prisma.student.findUnique({ where: { id: studentId }, select: { id: true } });
  if (!s) throw new ServiceError("Student not found");
}

export async function recordPayment(studentId: string, input: PaymentInput, adminId: string) {
  await assertStudent(studentId);
  return prisma.feePayment.create({
    data: { ...input, note: input.note ?? null, studentId, recordedById: adminId },
  });
}

async function livePayment(studentId: string, id: string) {
  const p = await prisma.feePayment.findUnique({ where: { id } });
  if (!p || p.studentId !== studentId) throw new ServiceError("Payment not found");
  if (p.voidedAt) throw new ServiceError("This payment is already voided");
  return p;
}

export async function updatePayment(studentId: string, id: string, input: PaymentInput) {
  await livePayment(studentId, id);
  return prisma.feePayment.update({ where: { id }, data: { ...input, note: input.note ?? null } });
}

export async function voidPayment(studentId: string, id: string, reason: string) {
  await livePayment(studentId, id);
  return prisma.feePayment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
}

async function assertActiveItemType(itemTypeId: string) {
  const t = await prisma.itemType.findUnique({ where: { id: itemTypeId } });
  if (!t || !t.active) throw new ServiceError("Choose an available item");
}

export async function recordItem(studentId: string, input: ItemInput, adminId: string) {
  await assertStudent(studentId);
  await assertActiveItemType(input.itemTypeId);
  return prisma.itemIssued.create({
    data: { ...input, note: input.note ?? null, studentId, recordedById: adminId },
  });
}

async function liveItem(studentId: string, id: string) {
  const item = await prisma.itemIssued.findUnique({ where: { id } });
  if (!item || item.studentId !== studentId) throw new ServiceError("Item entry not found");
  if (item.voidedAt) throw new ServiceError("This item entry is already voided");
  return item;
}

export async function updateItem(studentId: string, id: string, input: ItemInput) {
  const item = await liveItem(studentId, id);
  if (item.itemTypeId !== input.itemTypeId) await assertActiveItemType(input.itemTypeId);
  return prisma.itemIssued.update({ where: { id }, data: { ...input, note: input.note ?? null } });
}

export async function voidItem(studentId: string, id: string, reason: string) {
  await liveItem(studentId, id);
  return prisma.itemIssued.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
}

export async function studentFeeStatus(
  studentId: string,
): Promise<{ status: FeeStatus; paid: number; balance: number; feePerTerm: number; term: string }> {
  const { currentTerm } = await getSettings();
  const student = await prisma.student.findUniqueOrThrow({
    where: { id: studentId },
    include: { class: true, payments: { where: { term: currentTerm } } },
  });
  return {
    ...feeStatus(student.payments, currentTerm, student.class.feePerTerm),
    feePerTerm: student.class.feePerTerm,
    term: currentTerm,
  };
}

/** Terms to offer when recording a payment: the current term, then every term already used (most recent first). */
export async function listTerms(): Promise<string[]> {
  const { currentTerm } = await getSettings();
  const used = await prisma.feePayment.groupBy({
    by: ["term"],
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
  });
  return [currentTerm, ...used.map((u) => u.term).filter((t) => t !== currentTerm)];
}
