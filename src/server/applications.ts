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
