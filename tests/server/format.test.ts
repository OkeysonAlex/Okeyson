import { expect, test } from "vitest";
import { todayIn } from "@/lib/format";

test("today is the school's local date, not the UTC date", () => {
  // 23:30 UTC on 3 Dec is already 00:30 on 4 Dec in Lagos (UTC+1).
  expect(todayIn("Africa/Lagos", new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-04");
  expect(todayIn("UTC", new Date("2026-12-03T23:30:00Z"))).toBe("2026-12-03");
  // Behind UTC: still the previous day.
  expect(todayIn("America/New_York", new Date("2026-12-04T03:00:00Z"))).toBe("2026-12-03");
});
