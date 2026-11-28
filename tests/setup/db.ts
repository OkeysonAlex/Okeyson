import { prisma } from "@/server/db";

/** Deletes every row, children before parents. */
export async function resetDb() {
  await prisma.$transaction([
    prisma.feePayment.deleteMany(),
    prisma.itemIssued.deleteMany(),
    prisma.emergencyContact.deleteMany(),
    prisma.student.deleteMany(),
    prisma.application.deleteMany(),
    prisma.itemType.deleteMany(),
    prisma.schoolClass.deleteMany(),
    prisma.setting.deleteMany(),
    prisma.admin.deleteMany(),
  ]);
}
