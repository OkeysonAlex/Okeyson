export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function toDateInput(d: Date | string): string {
  return new Date(d).toISOString().slice(0, 10);
}

/** The calendar date (YYYY-MM-DD) in the given time zone, e.g. the school's, not the server's UTC date. */
export function todayIn(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function fullName(p: { firstName: string; lastName: string; otherNames?: string | null }) {
  return [p.firstName, p.otherNames, p.lastName].filter(Boolean).join(" ");
}

export const genderLabel = (g: string) => (g === "MALE" ? "Male" : g === "FEMALE" ? "Female" : g);
