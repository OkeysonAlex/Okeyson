import { beforeEach, expect, test } from "vitest";
import {
  authenticate,
  createAdmin,
  hashPassword,
  listAdmins,
  loadActiveAdmin,
  loadSessionAdmin,
  sessionFor,
  resetAdminPassword,
  setAdminActive,
  verifyPassword,
} from "@/server/auth";
import { ServiceError } from "@/server/errors";
import { resetDb } from "../setup/db";

beforeEach(resetDb);

test("hashes and verifies passwords", async () => {
  const hash = await hashPassword("s3cret-pass");
  expect(hash).not.toBe("s3cret-pass");
  expect(await verifyPassword("s3cret-pass", hash)).toBe(true);
  expect(await verifyPassword("wrong", hash)).toBe(false);
});

test("authenticate accepts the right password, case-insensitive email", async () => {
  const a = await createAdmin({ name: "Bola", email: "bola@school.test", password: "password1" });
  expect(await authenticate("BOLA@school.test", "password1")).toEqual({ id: a.id, name: "Bola" });
  expect(await authenticate("bola@school.test", "nope")).toBeNull();
  expect(await authenticate("ghost@school.test", "password1")).toBeNull();
});

test("a deactivated admin can no longer log in or use an existing session", async () => {
  const me = await createAdmin({ name: "Me", email: "me@school.test", password: "password1" });
  const other = await createAdmin({ name: "Other", email: "other@school.test", password: "password1" });
  expect(await loadActiveAdmin(other.id)).not.toBeNull();
  await setAdminActive(other.id, false, me.id);
  expect(await authenticate("other@school.test", "password1")).toBeNull();
  expect(await loadActiveAdmin(other.id)).toBeNull();
});

test("admins cannot deactivate themselves", async () => {
  const me = await createAdmin({ name: "Me", email: "me@school.test", password: "password1" });
  await expect(setAdminActive(me.id, false, me.id)).rejects.toThrow(new ServiceError("You can't deactivate yourself"));
});

test("duplicate admin emails are refused", async () => {
  await createAdmin({ name: "A", email: "a@school.test", password: "password1" });
  await expect(createAdmin({ name: "B", email: "a@school.test", password: "password2" })).rejects.toBeInstanceOf(ServiceError);
});

test("reset password replaces the old one; list hides hashes", async () => {
  const a = await createAdmin({ name: "A", email: "a@school.test", password: "password1" });
  await resetAdminPassword(a.id, "newpassword");
  expect(await authenticate("a@school.test", "password1")).toBeNull();
  expect(await authenticate("a@school.test", "newpassword")).not.toBeNull();
  const [listed] = await listAdmins();
  expect(listed).not.toHaveProperty("passwordHash");
});

test("resetting a password ends that admin's existing sessions", async () => {
  const a = await createAdmin({ name: "A", email: "a@school.test", password: "password1" });
  const before = await sessionFor(a.id);
  expect(await loadSessionAdmin(before)).not.toBeNull();
  await resetAdminPassword(a.id, "newpassword");
  expect(await loadSessionAdmin(before)).toBeNull();
  expect(await loadSessionAdmin(await sessionFor(a.id))).not.toBeNull();
});

test("acting on an admin that no longer exists gives a clear error", async () => {
  const me = await createAdmin({ name: "Me", email: "me@school.test", password: "password1" });
  await expect(setAdminActive("missing", false, me.id)).rejects.toThrow(new ServiceError("Admin not found"));
  await expect(resetAdminPassword("missing", "password1")).rejects.toThrow(new ServiceError("Admin not found"));
});
