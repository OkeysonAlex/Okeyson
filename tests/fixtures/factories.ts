import { prisma } from "@/server/db";

export const isoYearsAgo = (years: number) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  return d.toISOString().slice(0, 10);
};

export const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);

export function makeClass(name = "Primary 1", feePerTerm = 500000, active = true) {
  return prisma.schoolClass.create({ data: { name, feePerTerm, active } });
}

export function makeAdmin(email = "admin@test.local") {
  return prisma.admin.create({ data: { name: "Test Admin", email, passwordHash: "x" } });
}

export function applicationInput(requestedClassId: string) {
  return {
    firstName: "Ada",
    lastName: "Obi",
    dateOfBirth: new Date(`${isoYearsAgo(8)}T00:00:00Z`),
    gender: "FEMALE" as const,
    requestedClassId,
    contacts: [{ name: "Ngozi Obi", relationship: "Mother", phone: "08012345678" }],
    allergies: "Peanuts",
  };
}

export function applicationFormData(requestedClassId: string, overrides: Record<string, string> = {}) {
  const fd = new FormData();
  const fields: Record<string, string> = {
    firstName: "Ada",
    lastName: "Obi",
    otherNames: "",
    dateOfBirth: isoYearsAgo(8),
    gender: "FEMALE",
    requestedClassId,
    "contacts.0.name": "Ngozi Obi",
    "contacts.0.relationship": "Mother",
    "contacts.0.phone": "08012345678",
    "contacts.0.email": "",
    allergies: "",
    confirm: "on",
    ...overrides,
  };
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  fd.set("birthCertificate", new File([PDF_BYTES], "cert.pdf", { type: "application/pdf" }));
  return fd;
}
