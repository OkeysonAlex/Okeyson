import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fullName, toDateInput } from "@/lib/format";
import { requireAdmin } from "@/server/auth";
import { listClasses } from "@/server/settings";
import { getStudent } from "@/server/students";
import { StudentEditForm } from "./StudentEditForm";

export const metadata: Metadata = { title: "Edit student" };

export default async function EditStudentPage({ params }: PageProps<"/admin/students/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  const [s, classes] = await Promise.all([getStudent(id), listClasses({ includeInactive: true })]);
  if (!s) notFound();

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={`/admin/students/${s.id}`} className="text-sm text-slate-500 hover:text-slate-800">
          ← {fullName(s)}
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Edit student</h1>
      </div>
      <StudentEditForm
        classes={classes.filter((c) => c.active || c.id === s.classId).map((c) => ({ id: c.id, name: c.name }))}
        values={{
          id: s.id,
          firstName: s.firstName,
          lastName: s.lastName,
          otherNames: s.otherNames ?? "",
          dateOfBirth: toDateInput(s.dateOfBirth),
          gender: s.gender,
          classId: s.classId,
          allergies: s.allergies ?? "",
          conditions: s.conditions ?? "",
          medications: s.medications ?? "",
          doctorName: s.doctorName ?? "",
          doctorPhone: s.doctorPhone ?? "",
          contacts: s.contacts.map((c) => ({ name: c.name, relationship: c.relationship, phone: c.phone, email: c.email ?? "" })),
        }}
      />
    </div>
  );
}
