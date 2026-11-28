import { approveApplication, createApplication } from "@/server/applications";
import { prisma } from "@/server/db";
import { applicationInput, makeAdmin, makeClass } from "./factories";

/** Creates an admin, a class (fee 5000) and an enrolled student via the real approval flow. */
export async function enrolledStudent(
  overrides: { firstName?: string; lastName?: string; className?: string; feePerTerm?: number } = {},
) {
  const cls =
    (await prisma.schoolClass.findUnique({ where: { name: overrides.className ?? "Primary 1" } })) ??
    (await makeClass(overrides.className ?? "Primary 1", overrides.feePerTerm ?? 5000));
  const admin = (await prisma.admin.findFirst()) ?? (await makeAdmin());
  const input = { ...applicationInput(cls.id), ...pick(overrides, ["firstName", "lastName"]) };
  const { reference } = await createApplication(input, "cert.pdf");
  const app = await prisma.application.findUniqueOrThrow({ where: { reference } });
  const { studentId, admissionNumber } = await approveApplication(app.id, cls.id, admin.id);
  return { studentId, admissionNumber, admin, cls };
}

function pick<T extends object>(o: T, keys: (keyof T)[]): Partial<T> {
  return Object.fromEntries(keys.filter((k) => o[k] !== undefined).map((k) => [k, o[k]])) as Partial<T>;
}
