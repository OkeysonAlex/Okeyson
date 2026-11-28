import { beforeEach, expect, test } from "vitest";
import { prisma } from "@/server/db";
import {
  approveApplication,
  createApplication,
  getApplication,
  listApplications,
  rejectApplication,
} from "@/server/applications";
import { ServiceError } from "@/server/errors";
import { resetDb } from "../setup/db";
import { applicationInput, makeAdmin, makeClass } from "../fixtures/factories";

beforeEach(resetDb);
const year = new Date().getFullYear();

async function setup() {
  const requested = await makeClass("Primary 1");
  const assigned = await makeClass("Primary 2");
  const admin = await makeAdmin();
  const { reference } = await createApplication(applicationInput(requested.id), "cert.pdf");
  const app = await prisma.application.findUniqueOrThrow({ where: { reference } });
  return { requested, assigned, admin, app };
}

test("approving creates a student in the assigned class with copied contacts", async () => {
  const { assigned, admin, app } = await setup();
  const { studentId, admissionNumber } = await approveApplication(app.id, assigned.id, admin.id);
  expect(admissionNumber).toBe(`STU-${year}-0001`);
  const student = await prisma.student.findUniqueOrThrow({ where: { id: studentId }, include: { contacts: true } });
  expect(student.classId).toBe(assigned.id);
  expect(student.firstName).toBe("Ada");
  expect(student.allergies).toBe("Peanuts");
  expect(student.birthCertificateId).toBe("cert.pdf");
  expect(student.contacts.map((c) => c.phone)).toEqual(["08012345678"]);
  const reviewed = await getApplication(app.id);
  expect(reviewed?.status).toBe("APPROVED");
  expect(reviewed?.reviewedBy?.name).toBe("Test Admin");
  expect(reviewed?.student?.id).toBe(studentId);
});

test("an application can only be approved once", async () => {
  const { assigned, admin, app } = await setup();
  await approveApplication(app.id, assigned.id, admin.id);
  await expect(approveApplication(app.id, assigned.id, admin.id)).rejects.toThrow(
    new ServiceError("Application already reviewed"),
  );
});

test("two simultaneous approvals create exactly one student", async () => {
  const { assigned, admin, app } = await setup();
  const results = await Promise.allSettled([
    approveApplication(app.id, assigned.id, admin.id),
    approveApplication(app.id, assigned.id, admin.id),
  ]);
  expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
  expect(await prisma.student.count()).toBe(1);
});

test("approving into an unknown class is refused", async () => {
  const { admin, app } = await setup();
  await expect(approveApplication(app.id, "nope", admin.id)).rejects.toBeInstanceOf(ServiceError);
  expect((await getApplication(app.id))?.status).toBe("PENDING");
});

test("rejecting stores the reason and blocks later approval", async () => {
  const { assigned, admin, app } = await setup();
  await rejectApplication(app.id, "Class is full", admin.id);
  const r = await getApplication(app.id);
  expect(r?.status).toBe("REJECTED");
  expect(r?.rejectionReason).toBe("Class is full");
  await expect(approveApplication(app.id, assigned.id, admin.id)).rejects.toBeInstanceOf(ServiceError);
});

test("an approved application cannot be rejected", async () => {
  const { assigned, admin, app } = await setup();
  await approveApplication(app.id, assigned.id, admin.id);
  await expect(rejectApplication(app.id, "Changed mind", admin.id)).rejects.toBeInstanceOf(ServiceError);
});

test("editing the student later does not change the application", async () => {
  const { assigned, admin, app } = await setup();
  const { studentId } = await approveApplication(app.id, assigned.id, admin.id);
  await prisma.student.update({ where: { id: studentId }, data: { firstName: "Adaeze" } });
  expect((await getApplication(app.id))?.firstName).toBe("Ada");
});

test("lists by status, newest first", async () => {
  const { requested, admin, app } = await setup();
  await createApplication({ ...applicationInput(requested.id), firstName: "Second" }, "c2.pdf");
  await rejectApplication(app.id, "Duplicate", admin.id);
  const pending = await listApplications("PENDING");
  expect(pending.map((a) => a.firstName)).toEqual(["Second"]);
  expect(pending[0].requestedClass.name).toBe("Primary 1");
  expect((await listApplications()).map((a) => a.firstName)).toEqual(["Second", "Ada"]);
});
