export function formatDate(d: Date | string | null | undefined): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function toDateInput(d: Date | string): string {
  return new Date(d).toISOString().slice(0, 10);
}

export function todayInput(): string {
  return new Date().toISOString().slice(0, 10);
}

export function fullName(p: { firstName: string; lastName: string; otherNames?: string | null }) {
  return [p.firstName, p.otherNames, p.lastName].filter(Boolean).join(" ");
}

export const genderLabel = (g: string) => (g === "MALE" ? "Male" : g === "FEMALE" ? "Female" : g);
