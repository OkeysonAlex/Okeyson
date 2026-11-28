export function ageOn(dob: Date, on: Date = new Date()): number {
  let age = on.getUTCFullYear() - dob.getUTCFullYear();
  const m = on.getUTCMonth() - dob.getUTCMonth();
  if (m < 0 || (m === 0 && on.getUTCDate() < dob.getUTCDate())) age--;
  return age;
}

/** "1,500.50" → 150050 (smallest unit). Returns null for anything that isn't a non-negative amount with ≤2 decimals. */
export function parseMoney(input: string): number | null {
  const s = input.trim();
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.replace(/,/g, "").split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function formatMoney(minor: number, currency: string): string {
  const major = (minor / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency}${major}`;
}

export type FeeStatus = "PAID" | "PART_PAID" | "UNPAID";

export function feeStatus(
  payments: { amount: number; term: string; voidedAt: Date | null }[],
  term: string,
  feePerTerm: number,
): { status: FeeStatus; paid: number; balance: number } {
  const paid = payments
    .filter((p) => p.term === term && p.voidedAt === null)
    .reduce((sum, p) => sum + p.amount, 0);
  const balance = Math.max(0, feePerTerm - paid);
  const status: FeeStatus = paid >= feePerTerm ? "PAID" : paid === 0 ? "UNPAID" : "PART_PAID";
  return { status, paid, balance };
}

export function formatReference(prefix: "APP" | "STU", year: number, seq: number): string {
  return `${prefix}-${year}-${String(seq).padStart(4, "0")}`;
}
