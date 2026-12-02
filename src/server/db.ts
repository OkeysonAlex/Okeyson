import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Neon's connection strings use sslmode=require, which the pg driver is going to weaken
 * (no certificate check) in a future version. verify-full keeps today's behaviour:
 * encrypted and certificate-verified.
 */
export function withVerifiedSsl(url: string): string {
  return url.replace(/([?&])sslmode=require\b/, "$1sslmode=verify-full");
}

function createClient() {
  // Connecting is lazy, so a missing URL only fails when a page actually queries the
  // database, not during `next build`.
  const connectionString = withVerifiedSsl(process.env.DATABASE_URL ?? "");
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString }),
    // Neon can take a second or two to wake from idle; don't let that abort a transaction.
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
