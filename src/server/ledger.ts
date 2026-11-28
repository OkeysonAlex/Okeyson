import { prisma } from "./db";
import { type FeeStatus, feeStatus } from "./domain";
import { ServiceError } from "./errors";
import { getSettings } from "./settings";
import type { ItemInput, PaymentInput } from "./validation";

export function recordPayment(studentId: string, input: PaymentInput, adminId: string) {
  return prisma.feePayment.create({
    data: { ...input, note: input.note ?? null, studentId, recordedById: adminId },
  });
}

async function livePayment(id: string) {
  const p = await prisma.feePayment.findUnique({ where: { id } });
  if (!p) throw new ServiceError("Payment not found");
  if (p.voidedAt) throw new ServiceError("This payment is already voided");
  return p;
}

export async function updatePayment(id: string, input: PaymentInput) {
  await livePayment(id);
  return prisma.feePayment.update({ where: { id }, data: { ...input, note: input.note ?? null } });
}

export async function voidPayment(id: string, reason: string) {
  await livePayment(id);
  return prisma.feePayment.update({ where: { id }, data: { voidedAt: new Date(), voidReason: reason } });
}

async function assertActiveItemType(itemTypeId: string) {
  const t = await prisma.itemType.findUnique({ where: { id: itemTypeId } });
  if (!t || !t.active) throw new ServiceError("Choose an available item");
}

export async function recordItem(studentId: string, input: ItemInput, adminId: string) {
  await assertActiveItemType(input.itemTypeId);
  return prisma.itemIssued.create({
    data: { ...input, note: input.note ?? null, studentId, recordedById: adminId },
  });
}

async function liveItem(id: string) {
  const item = await prisma.itemIssued.findUnique({ where: { id } });
  if (!item) throw new ServiceError("Item entry not found");
  if (item.voidedAt) throw new ServiceError("This item entry is already voided");
  return item;
}

export async function updateItem(id: string, input: ItemInput) {
  const item = await liveItem(id);
  if (item.itemTypeId !== input.itemTypeId) await assertActiveItemType(input.itemTypeId);
  return prisma.itemIssued.update({ where: { id }, data: { ...input, note: input.note ?? null } });
}

export async function voidItem(id: string, reason: string) {
  await liveItem(id);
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
