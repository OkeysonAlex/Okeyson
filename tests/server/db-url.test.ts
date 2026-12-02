import { expect, test } from "vitest";
import { withVerifiedSsl } from "@/server/db";

test("upgrades sslmode=require to verify-full and leaves other settings alone", () => {
  expect(withVerifiedSsl("postgresql://u:p@h/db?sslmode=require&channel_binding=require")).toBe(
    "postgresql://u:p@h/db?sslmode=verify-full&channel_binding=require",
  );
  expect(withVerifiedSsl("postgresql://u:p@h/db?channel_binding=require&sslmode=require")).toBe(
    "postgresql://u:p@h/db?channel_binding=require&sslmode=verify-full",
  );
  expect(withVerifiedSsl("postgresql://u:p@h/db?sslmode=disable")).toBe("postgresql://u:p@h/db?sslmode=disable");
});
