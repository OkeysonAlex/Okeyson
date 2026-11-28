import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import { resetDb } from "../setup/db";

beforeEach(resetDb);

test("stores and reads a class", async () => {
  await prisma.schoolClass.create({ data: { name: "JSS1", feePerTerm: 5000000 } });
  const found = await prisma.schoolClass.findUnique({ where: { name: "JSS1" } });
  expect(found?.feePerTerm).toBe(5000000);
});

test("class names are unique", async () => {
  await prisma.schoolClass.create({ data: { name: "JSS1", feePerTerm: 1 } });
  await expect(
    prisma.schoolClass.create({ data: { name: "JSS1", feePerTerm: 2 } }),
  ).rejects.toThrow();
});
