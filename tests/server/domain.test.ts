import { describe, expect, test } from "vitest";
import { ageOn, feeStatus, formatMoney, formatReference, parseMoney } from "@/server/domain";

describe("ageOn", () => {
  test("counts a birthday only once it has happened", () => {
    expect(ageOn(new Date("2015-06-15"), new Date("2026-06-14"))).toBe(10);
    expect(ageOn(new Date("2015-06-15"), new Date("2026-06-15"))).toBe(11);
  });
});

describe("parseMoney", () => {
  test.each([
    ["1,500.50", 150050],
    ["1500", 150000],
    ["0.5", 50],
    [" 200 ", 20000],
  ])("parses %s", (input, expected) => {
    expect(parseMoney(input)).toBe(expected);
  });
  test.each(["abc", "-5", "1.234", "", "1,,0"])("rejects %s", (input) => {
    expect(parseMoney(input)).toBeNull();
  });
});

test("formatMoney", () => {
  expect(formatMoney(150050, "₦")).toBe("₦1,500.50");
  expect(formatMoney(0, "$")).toBe("$0.00");
});

describe("feeStatus", () => {
  const p = (amount: number, term = "T1", voidedAt: Date | null = null) => ({ amount, term, voidedAt });
  test("no payments is unpaid", () => {
    expect(feeStatus([], "T1", 5000)).toEqual({ status: "UNPAID", paid: 0, balance: 5000 });
  });
  test("partial payment", () => {
    expect(feeStatus([p(2000)], "T1", 5000)).toEqual({ status: "PART_PAID", paid: 2000, balance: 3000 });
  });
  test("other terms are ignored", () => {
    expect(feeStatus([p(5000), p(9999, "T2")], "T1", 5000).status).toBe("PAID");
  });
  test("overpayment is paid with zero balance", () => {
    expect(feeStatus([p(7000)], "T1", 5000)).toEqual({ status: "PAID", paid: 7000, balance: 0 });
  });
  test("voided payments do not count", () => {
    expect(feeStatus([p(5000, "T1", new Date())], "T1", 5000).status).toBe("UNPAID");
  });
});

test("formatReference", () => {
  expect(formatReference("APP", 2026, 42)).toBe("APP-2026-0042");
  expect(formatReference("STU", 2026, 12345)).toBe("STU-2026-12345");
});

test("a class with no fee counts as paid", () => {
  expect(feeStatus([], "T1", 0)).toEqual({ status: "PAID", paid: 0, balance: 0 });
});
