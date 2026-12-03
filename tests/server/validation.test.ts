import { describe, expect, test } from "vitest";
import { applicationSchema, classSchema, paymentSchema } from "@/server/validation";

const isoYearsAgo = (years: number, days = 0) => {
  const d = new Date();
  d.setUTCFullYear(d.getUTCFullYear() - years);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

export const validApplication = () => ({
  firstName: " Ada ",
  lastName: "Obi",
  otherNames: "",
  dateOfBirth: isoYearsAgo(8),
  gender: "FEMALE",
  requestedClassId: "class-1",
  contacts: [{ name: "Ngozi Obi", relationship: "Mother", phone: "+234 801 234 5678", email: "" }],
  allergies: "Peanuts",
  conditions: "",
  medications: "",
  doctorName: "",
  doctorPhone: "",
});

const fieldErrors = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
  Object.fromEntries((r.error?.issues ?? []).map((i) => [i.path.join("."), i.message]));

describe("applicationSchema", () => {
  test("accepts a valid application and normalises it", () => {
    const r = applicationSchema.safeParse(validApplication());
    expect(r.success).toBe(true);
    expect(r.data?.firstName).toBe("Ada");
    expect(r.data?.otherNames).toBeUndefined();
    expect(r.data?.contacts[0].email).toBeUndefined();
    expect(r.data?.dateOfBirth).toBeInstanceOf(Date);
  });

  test("requires at least one emergency contact", () => {
    const r = applicationSchema.safeParse({ ...validApplication(), contacts: [] });
    expect(fieldErrors(r)).toHaveProperty("contacts");
  });

  test("rejects a date of birth in the future", () => {
    const r = applicationSchema.safeParse({ ...validApplication(), dateOfBirth: isoYearsAgo(0, 1) });
    expect(fieldErrors(r).dateOfBirth).toBe("Date of birth can't be in the future");
  });

  test("rejects an age outside 1 to 25", () => {
    const r = applicationSchema.safeParse({ ...validApplication(), dateOfBirth: isoYearsAgo(30) });
    expect(fieldErrors(r).dateOfBirth).toBe("Age must be between 1 and 25");
  });

  test("rejects an invalid phone number", () => {
    const app = validApplication();
    app.contacts[0].phone = "abc";
    expect(fieldErrors(applicationSchema.safeParse(app))).toHaveProperty("contacts.0.phone");
  });
});

describe("paymentSchema", () => {
  test("converts the amount to the smallest unit", () => {
    const r = paymentSchema.safeParse({ term: "T1", amount: "1,500.50", datePaid: "2026-11-01", receiptNumber: "R1", note: "" });
    expect(r.data?.amount).toBe(150050);
  });
  test("rejects a zero amount", () => {
    const r = paymentSchema.safeParse({ term: "T1", amount: "0", datePaid: "2026-11-01", receiptNumber: "R1" });
    expect(fieldErrors(r)).toHaveProperty("amount");
  });
});

describe("dates and amounts", () => {
  const payment = (o: Record<string, string>) =>
    paymentSchema.safeParse({ term: "T1", amount: "100", datePaid: "2026-11-01", receiptNumber: "R1", ...o });

  test.each(["2026-02-30", "2026-04-31", "2025-02-29", "2026-13-01", "2026-00-10"])("rejects the impossible date %s", (d) => {
    expect(fieldErrors(payment({ datePaid: d }))).toEqual({ datePaid: "Enter a valid date paid" });
  });

  test("accepts 29 February in a leap year", () => {
    expect(payment({ datePaid: "2028-02-29" }).success).toBe(true);
  });

  test("rejects an impossible date of birth", () => {
    expect(fieldErrors(applicationSchema.safeParse({ ...validApplication(), dateOfBirth: "2019-02-30" }))).toEqual({
      dateOfBirth: "Enter a valid date of birth",
    });
  });

  test("caps amounts at 20,000,000.00", () => {
    expect(payment({ amount: "20,000,000.00" }).success).toBe(true);
    expect(fieldErrors(payment({ amount: "20,000,000.01" }))).toEqual({ amount: "Amount must be 20,000,000.00 or less" });
    expect(fieldErrors(payment({ amount: "99999999999999999999" }))).toEqual({ amount: "Amount must be 20,000,000.00 or less" });
    expect(fieldErrors(classSchema.safeParse({ name: "JSS 1", feePerTerm: "30000000" }))).toEqual({
      feePerTerm: "Fee per term must be 20,000,000.00 or less",
    });
  });
});
