import { prisma } from "./db";
import { notFoundAs, uniqueOr } from "./errors";

export type Settings = { currentTerm: string; currency: string };

const DEFAULTS: Settings = { currentTerm: "2026/2027 First Term", currency: "₦" };

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany();
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return {
    currentTerm: map.currentTerm ?? DEFAULTS.currentTerm,
    currency: map.currency ?? DEFAULTS.currency,
  };
}

export async function updateSettings(input: Settings): Promise<void> {
  await prisma.$transaction(
    Object.entries(input).map(([key, value]) =>
      prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } }),
    ),
  );
}

export function listClasses(opts: { includeInactive?: boolean } = {}) {
  return prisma.schoolClass.findMany({
    where: opts.includeInactive ? {} : { active: true },
    orderBy: { name: "asc" },
  });
}

export function createClass(input: { name: string; feePerTerm: number }) {
  return uniqueOr("A class with that name already exists", () =>
    prisma.schoolClass.create({ data: input }),
  );
}

export function updateClass(id: string, input: { name: string; feePerTerm: number; active: boolean }) {
  return uniqueOr("A class with that name already exists", () =>
    notFoundAs("Class not found", () => prisma.schoolClass.update({ where: { id }, data: input })),
  );
}

export function listItemTypes(opts: { includeInactive?: boolean } = {}) {
  return prisma.itemType.findMany({
    where: opts.includeInactive ? {} : { active: true },
    orderBy: { name: "asc" },
  });
}

export function createItemType(input: { name: string }) {
  return uniqueOr("An item with that name already exists", () => prisma.itemType.create({ data: input }));
}

export function updateItemType(id: string, input: { name: string; active: boolean }) {
  return uniqueOr("An item with that name already exists", () =>
    notFoundAs("Item not found", () => prisma.itemType.update({ where: { id }, data: input })),
  );
}
