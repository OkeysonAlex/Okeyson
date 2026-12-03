import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { ServiceError } from "@/server/errors";
import {
  recordItem,
  recordPayment,
  studentFeeStatus,
  updateItem,
  updatePayment,
  voidItem,
  voidPayment,
} from "@/server/ledger";
import { updateSettings } from "@/server/settings";
import { resetDb } from "../setup/db";
import { enrolledStudent } from "../fixtures/students";

const TERM = "2026/2027 First Term";
beforeEach(async () => {
  await resetDb();
  await updateSettings({ currentTerm: TERM, currency: "₦" });
});

const pay = (amount: number, term = TERM) => ({
  term,
  amount,
  datePaid: new Date("2026-11-01T00:00:00Z"),
  receiptNumber: "R-1",
});

test("payments move the status from unpaid to part-paid to paid, and voiding reverses it", async () => {
  const { studentId, admin } = await enrolledStudent({ feePerTerm: 5000 });
  expect((await studentFeeStatus(studentId)).status).toBe("UNPAID");

  await recordPayment(studentId, pay(2000), admin.id);
  expect(await studentFeeStatus(studentId)).toMatchObject({ status: "PART_PAID", paid: 2000, balance: 3000, feePerTerm: 5000, term: TERM });

  const second = await recordPayment(studentId, pay(3000), admin.id);
  expect((await studentFeeStatus(studentId)).status).toBe("PAID");

  await voidPayment(studentId, second.id, "Cheque bounced");
  expect((await studentFeeStatus(studentId)).status).toBe("PART_PAID");
  const voided = await prisma.feePayment.findUniqueOrThrow({ where: { id: second.id } });
  expect(voided.voidReason).toBe("Cheque bounced");
  expect(voided.voidedAt).not.toBeNull();

  await expect(voidPayment(studentId, second.id, "again")).rejects.toThrow(new ServiceError("This payment is already voided"));
});

test("payments for other terms do not count toward the current term", async () => {
  const { studentId, admin } = await enrolledStudent({ feePerTerm: 5000 });
  await recordPayment(studentId, pay(5000, "Old Term"), admin.id);
  expect((await studentFeeStatus(studentId)).status).toBe("UNPAID");
});

test("a voided payment cannot be edited; a live one can", async () => {
  const { studentId, admin } = await enrolledStudent({ feePerTerm: 5000 });
  const p = await recordPayment(studentId, pay(1000), admin.id);
  await updatePayment(studentId, p.id, { ...pay(5000), receiptNumber: "R-2" });
  expect((await studentFeeStatus(studentId)).status).toBe("PAID");
  await voidPayment(studentId, p.id, "Entered twice");
  await expect(updatePayment(studentId, p.id, pay(1))).rejects.toBeInstanceOf(ServiceError);
});

test("items: inactive types refused; record, edit and void", async () => {
  const { studentId, admin } = await enrolledStudent();
  const uniform = await prisma.itemType.create({ data: { name: "Uniform" } });
  const old = await prisma.itemType.create({ data: { name: "Old badge", active: false } });
  const given = { quantity: 2, dateGiven: new Date("2026-11-02T00:00:00Z") };

  await expect(recordItem(studentId, { ...given, itemTypeId: old.id }, admin.id)).rejects.toBeInstanceOf(ServiceError);

  const item = await recordItem(studentId, { ...given, itemTypeId: uniform.id }, admin.id);
  await updateItem(studentId, item.id, { ...given, itemTypeId: uniform.id, quantity: 3 });
  expect((await prisma.itemIssued.findUniqueOrThrow({ where: { id: item.id } })).quantity).toBe(3);

  await voidItem(studentId, item.id, "Returned");
  await expect(voidItem(studentId, item.id, "Returned")).rejects.toBeInstanceOf(ServiceError);
  await expect(updateItem(studentId, item.id, { ...given, itemTypeId: uniform.id })).rejects.toBeInstanceOf(ServiceError);
});

test("a payment or item can only be edited or voided from the student it belongs to", async () => {
  const { studentId, admin } = await enrolledStudent({ firstName: "Ada" });
  const other = await enrolledStudent({ firstName: "Bayo" });
  const uniform = await prisma.itemType.create({ data: { name: "Uniform" } });
  const p = await recordPayment(studentId, pay(1000), admin.id);
  const item = await recordItem(studentId, { itemTypeId: uniform.id, quantity: 1, dateGiven: new Date() }, admin.id);

  const notFound = (msg: string) => new ServiceError(msg);
  await expect(updatePayment(other.studentId, p.id, pay(9))).rejects.toThrow(notFound("Payment not found"));
  await expect(voidPayment(other.studentId, p.id, "wrong student")).rejects.toThrow(notFound("Payment not found"));
  await expect(
    updateItem(other.studentId, item.id, { itemTypeId: uniform.id, quantity: 9, dateGiven: new Date() }),
  ).rejects.toThrow(notFound("Item entry not found"));
  await expect(voidItem(other.studentId, item.id, "wrong student")).rejects.toThrow(notFound("Item entry not found"));

  expect((await prisma.feePayment.findUniqueOrThrow({ where: { id: p.id } })).amount).toBe(1000);
  expect(await prisma.feePayment.count({ where: { voidedAt: { not: null } } })).toBe(0);
  expect((await prisma.itemIssued.findUniqueOrThrow({ where: { id: item.id } })).quantity).toBe(1);
});

test("recording against a student that doesn't exist gives a clear error", async () => {
  const { admin } = await enrolledStudent();
  const uniform = await prisma.itemType.create({ data: { name: "Uniform" } });
  await expect(recordPayment("missing", pay(100), admin.id)).rejects.toThrow(new ServiceError("Student not found"));
  await expect(
    recordItem("missing", { itemTypeId: uniform.id, quantity: 1, dateGiven: new Date() }, admin.id),
  ).rejects.toThrow(new ServiceError("Student not found"));
});

test("term choices are the current term first, then terms already used, most recently used first", async () => {
  const { listTerms } = await import("@/server/ledger");
  const { studentId, admin } = await enrolledStudent();
  expect(await listTerms()).toEqual([TERM]);
  await recordPayment(studentId, pay(100, "2025/2026 Third Term"), admin.id);
  await recordPayment(studentId, pay(100, "2025/2026 First Term"), admin.id);
  await recordPayment(studentId, pay(100, TERM), admin.id);
  expect(await listTerms()).toEqual([TERM, "2025/2026 First Term", "2025/2026 Third Term"]);
});
