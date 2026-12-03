import { z } from "zod";
import { ageOn, formatMoney, parseMoney } from "./domain";

const required = (label: string, max = 80) =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .min(1, `${label} is required`)
    .max(max, `${label} must be ${max} characters or fewer`);

/** Optional text: blank becomes undefined. */
const optional = (label: string, max = 200) =>
  z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined))
    .pipe(z.string().max(max, `${label} must be ${max} characters or fewer`).optional());

const phone = (label = "Phone") =>
  z
    .string({ error: `${label} is required` })
    .trim()
    .regex(/^\+?[0-9 ()-]{7,20}$/, `Enter a valid ${label.toLowerCase()} number`);

const optionalPhone = (label: string) =>
  optional(label, 20).pipe(
    z
      .string()
      .regex(/^\+?[0-9 ()-]{7,20}$/, `Enter a valid ${label.toLowerCase()} number`)
      .optional(),
  );

const dateString = (label: string) =>
  z
    .string({ error: `${label} is required` })
    .regex(/^\d{4}-\d{2}-\d{2}$/, `Enter a valid ${label.toLowerCase()}`)
    // JS rolls 2026-02-30 over to 2 March, so a real date must read back the same.
    .refine((s) => isRealDate(s), `Enter a valid ${label.toLowerCase()}`)
    .transform((s) => new Date(`${s}T00:00:00Z`));

function isRealDate(s: string): boolean {
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** Amounts are stored as 32-bit integers in minor units; this cap keeps well inside that. */
export const MAX_MONEY = 2_000_000_000;

const money = (label: string, { positive }: { positive: boolean }) =>
  z.string({ error: `${label} is required` }).transform((s, ctx) => {
    const v = parseMoney(s);
    if (v === null) {
      ctx.addIssue({ code: "custom", message: `Enter a valid ${label.toLowerCase()}, e.g. 1,500.00` });
      return z.NEVER;
    }
    if (v > MAX_MONEY) {
      ctx.addIssue({ code: "custom", message: `${label} must be ${formatMoney(MAX_MONEY, "").trim()} or less` });
      return z.NEVER;
    }
    if (positive && v <= 0) {
      ctx.addIssue({ code: "custom", message: `${label} must be more than zero` });
      return z.NEVER;
    }
    return v;
  });

const dateOfBirth = dateString("Date of birth").superRefine((d, ctx) => {
  if (d.getTime() > Date.now()) {
    ctx.addIssue({ code: "custom", message: "Date of birth can't be in the future" });
    return;
  }
  const age = ageOn(d);
  if (age < 1 || age > 25) ctx.addIssue({ code: "custom", message: "Age must be between 1 and 25" });
});

export const contactSchema = z.object({
  name: required("Contact name"),
  relationship: required("Relationship", 40),
  phone: phone(),
  email: optional("Email", 120).pipe(z.email("Enter a valid email").optional()),
});

const studentFields = {
  firstName: required("First name"),
  lastName: required("Last name"),
  otherNames: optional("Other names", 80),
  dateOfBirth,
  gender: z.enum(["MALE", "FEMALE"], { error: "Select a gender" }),
  contacts: z
    .array(contactSchema)
    .min(1, "Add at least one emergency contact")
    .max(5, "You can add up to 5 emergency contacts"),
  allergies: optional("Allergies", 500),
  conditions: optional("Medical conditions", 500),
  medications: optional("Medications", 500),
  doctorName: optional("Doctor's name", 80),
  doctorPhone: optionalPhone("Doctor's phone"),
};

export const applicationSchema = z.object({
  ...studentFields,
  requestedClassId: required("Class"),
});
export type ApplicationInput = z.infer<typeof applicationSchema>;

export const studentUpdateSchema = z.object({
  ...studentFields,
  classId: required("Class"),
});
export type StudentUpdateInput = z.infer<typeof studentUpdateSchema>;

export const paymentSchema = z.object({
  term: required("Term"),
  amount: money("Amount", { positive: true }),
  datePaid: dateString("Date paid"),
  receiptNumber: required("Receipt number", 50),
  note: optional("Note"),
});
export type PaymentInput = z.infer<typeof paymentSchema>;

export const itemSchema = z.object({
  itemTypeId: required("Item"),
  quantity: z.coerce
    .number({ error: "Enter a quantity" })
    .int("Quantity must be a whole number")
    .min(1, "Quantity must be at least 1")
    .max(100, "Quantity must be 100 or fewer"),
  dateGiven: dateString("Date given"),
  note: optional("Note"),
});
export type ItemInput = z.infer<typeof itemSchema>;

export const voidSchema = z.object({
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(200),
});

export const rejectSchema = z.object({
  reason: z.string().trim().min(3, "Give a reason (at least 3 characters)").max(500),
});

export const classSchema = z.object({
  name: required("Class name", 40),
  feePerTerm: money("Fee per term", { positive: false }),
});

export const itemTypeSchema = z.object({ name: required("Item name", 40) });

export const settingsSchema = z.object({
  currentTerm: required("Current term", 60),
  currency: required("Currency", 5),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().min(1, "Email is required"),
  password: z.string().min(1, "Password is required"),
});

export const adminSchema = z.object({
  name: required("Name"),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: z.string().min(8, "Password must be at least 8 characters"),
});

export const passwordSchema = z.object({
  password: z.string().min(8, "Password must be at least 8 characters"),
});

/** Flattens Zod issues into { "contacts.0.phone": "message" } (first message per field). */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    out[key] ??= issue.message;
  }
  return out;
}
