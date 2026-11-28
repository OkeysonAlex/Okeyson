import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { url });
  }),
}));

import { submitApplication } from "@/app/apply/actions";
import { prisma } from "@/server/db";
import { createApplication } from "@/server/applications";
import { ServiceError } from "@/server/errors";
import { resetDb } from "../setup/db";
import { applicationFormData, applicationInput, isoYearsAgo, makeClass } from "../fixtures/factories";

let dir: string;
beforeEach(async () => {
  await resetDb();
  dir = mkdtempSync(join(tmpdir(), "apply-"));
  process.env.UPLOAD_DIR = dir;
});

const year = new Date().getFullYear();

test("creates applications with sequential references and stores contacts", async () => {
  const c = await makeClass();
  const a = await createApplication(applicationInput(c.id), "cert-1.pdf");
  const b = await createApplication(applicationInput(c.id), "cert-2.pdf");
  expect(a.reference).toBe(`APP-${year}-0001`);
  expect(b.reference).toBe(`APP-${year}-0002`);
  const stored = await prisma.application.findUnique({ where: { reference: a.reference }, include: { contacts: true } });
  expect(stored?.status).toBe("PENDING");
  expect(stored?.contacts.map((x) => x.name)).toEqual(["Ngozi Obi"]);
});

test("an unknown class is refused and nothing is stored", async () => {
  await expect(createApplication(applicationInput("nope"), "c.pdf")).rejects.toBeInstanceOf(ServiceError);
  expect(await prisma.application.count()).toBe(0);
});

test("submitApplication redirects to the confirmation page with the reference", async () => {
  const c = await makeClass();
  await expect(submitApplication({}, applicationFormData(c.id))).rejects.toMatchObject({
    url: `/apply/submitted?ref=APP-${year}-0001`,
  });
  expect(readdirSync(dir)).toHaveLength(1);
});

test("invalid input returns field errors and saves no file", async () => {
  const c = await makeClass();
  const state = await submitApplication({}, applicationFormData(c.id, { dateOfBirth: isoYearsAgo(40) }));
  expect(state.errors?.dateOfBirth).toBe("Age must be between 1 and 25");
  expect(readdirSync(dir)).toEqual([]);
});

test("a failed save removes the uploaded file", async () => {
  const c = await makeClass("Closed", 1, false);
  const state = await submitApplication({}, applicationFormData(c.id));
  expect(state.message).toBe("That class is not open for applications");
  expect(readdirSync(dir)).toEqual([]);
  expect(await prisma.application.count()).toBe(0);
});

test("the applicant must confirm the information is correct", async () => {
  const c = await makeClass();
  const fd = applicationFormData(c.id);
  fd.delete("confirm");
  const state = await submitApplication({}, fd);
  expect(state.errors?.confirm).toBe("Please confirm the information is correct");
  expect(readdirSync(dir)).toEqual([]);
});
