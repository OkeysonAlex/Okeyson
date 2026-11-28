import { beforeEach, expect, test } from "vitest";
import { getStudent, listStudents, updateStudent } from "@/server/students";
import { resetDb } from "../setup/db";
import { enrolledStudent } from "../fixtures/students";

beforeEach(resetDb);

test("search matches names case-insensitively and admission numbers", async () => {
  const ada = await enrolledStudent({ firstName: "Ada", lastName: "Obi" });
  await enrolledStudent({ firstName: "Musa", lastName: "Bello" });
  expect((await listStudents({ q: "ada" })).map((s) => s.firstName)).toEqual(["Ada"]);
  expect((await listStudents({ q: "BELLO" })).map((s) => s.firstName)).toEqual(["Musa"]);
  expect((await listStudents({ q: ada.admissionNumber })).map((s) => s.firstName)).toEqual(["Ada"]);
  expect((await listStudents({})).map((s) => s.lastName)).toEqual(["Bello", "Obi"]);
});

test("filters by class and reports current-term fee status", async () => {
  await enrolledStudent({ firstName: "Ada", className: "Primary 1" });
  const p2 = await enrolledStudent({ firstName: "Musa", className: "Primary 2" });
  const rows = await listStudents({ classId: p2.cls.id });
  expect(rows.map((s) => s.firstName)).toEqual(["Musa"]);
  expect(rows[0].fee.status).toBe("UNPAID");
  expect(rows[0].class.name).toBe("Primary 2");
});

test("updateStudent replaces contacts with the new set", async () => {
  const { studentId, cls } = await enrolledStudent();
  const before = await getStudent(studentId);
  await updateStudent(studentId, {
    firstName: "Adaeze",
    lastName: "Obi",
    dateOfBirth: before!.dateOfBirth,
    gender: "FEMALE",
    classId: cls.id,
    contacts: [
      { name: "Chidi Obi", relationship: "Father", phone: "08099999999" },
      { name: "Aunty Ify", relationship: "Aunt", phone: "08088888888" },
    ],
  });
  const after = await getStudent(studentId);
  expect(after?.firstName).toBe("Adaeze");
  expect(after?.allergies).toBeNull();
  expect(after?.contacts.map((c) => c.name).sort()).toEqual(["Aunty Ify", "Chidi Obi"]);
});

test("dashboard counts pending applications, students and unpaid students", async () => {
  const { getDashboardCounts } = await import("@/server/students");
  const { recordPayment } = await import("@/server/ledger");
  const { createApplication } = await import("@/server/applications");
  const { applicationInput } = await import("../fixtures/factories");
  const paid = await enrolledStudent({ firstName: "Ada", feePerTerm: 5000 });
  await enrolledStudent({ firstName: "Musa" });
  await createApplication(applicationInput(paid.cls.id), "c.pdf");
  await recordPayment(
    paid.studentId,
    { term: "2026/2027 First Term", amount: 1000, datePaid: new Date(), receiptNumber: "R" },
    paid.admin.id,
  );
  expect(await getDashboardCounts()).toEqual({ pendingApplications: 1, students: 2, unpaidThisTerm: 1 });
});

test("updating a student that no longer exists gives a clear error", async () => {
  const { cls } = await enrolledStudent();
  const { ServiceError } = await import("@/server/errors");
  await expect(
    updateStudent("missing", {
      firstName: "A",
      lastName: "B",
      dateOfBirth: new Date("2018-01-01T00:00:00Z"),
      gender: "MALE",
      classId: cls.id,
      contacts: [{ name: "C", relationship: "D", phone: "08000000000" }],
    }),
  ).rejects.toThrow(new ServiceError("Student not found"));
});
