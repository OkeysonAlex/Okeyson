/** Plain fields from a FormData (files and repeated keys ignored). */
export function formFields(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of fd.entries()) {
    if (typeof value === "string" && !(key in out)) out[key] = value;
  }
  return out;
}

/** Collects `contacts.0.name`, `contacts.1.phone`, … into an array (in index order, gaps skipped). */
export function formContacts(fd: FormData): Record<string, string>[] {
  const rows = new Map<number, Record<string, string>>();
  for (const [key, value] of fd.entries()) {
    const m = /^contacts\.(\d+)\.(\w+)$/.exec(key);
    if (!m || typeof value !== "string") continue;
    const i = Number(m[1]);
    rows.set(i, { ...rows.get(i), [m[2]]: value });
  }
  return [...rows.entries()].sort(([a], [b]) => a - b).map(([, row]) => row);
}
