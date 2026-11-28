import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { Button, inputClass } from "@/components/ui";
import { fullName } from "@/lib/format";
import { requireAdmin } from "@/server/auth";
import { ageOn, type FeeStatus } from "@/server/domain";
import { getSettings, listClasses } from "@/server/settings";
import { listStudents } from "@/server/students";

export const metadata: Metadata = { title: "Students" };

const FEE_FILTERS: { value: FeeStatus; label: string }[] = [
  { value: "UNPAID", label: "Unpaid" },
  { value: "PART_PAID", label: "Part-paid" },
  { value: "PAID", label: "Paid" },
];

export default async function StudentsPage({ searchParams }: PageProps<"/admin/students">) {
  await requireAdmin();
  const sp = await searchParams;
  const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
  const q = str(sp.q);
  const classId = str(sp.classId);
  const fee = FEE_FILTERS.find((f) => f.value === sp.fee)?.value;

  const [all, classes, settings] = await Promise.all([
    listStudents({ q, classId: classId || undefined }),
    listClasses({ includeInactive: true }),
    getSettings(),
  ]);
  const students = fee ? all.filter((s) => s.fee.status === fee) : all;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Students</h1>
      <form className="flex flex-wrap items-end gap-3" role="search">
        <input name="q" defaultValue={q} placeholder="Search name or admission no." aria-label="Search" className={`${inputClass} max-w-xs`} />
        <select name="classId" defaultValue={classId} aria-label="Class" className={`${inputClass} max-w-48`}>
          <option value="">All classes</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="fee" defaultValue={fee ?? ""} aria-label="Fee status" className={`${inputClass} max-w-48`}>
          <option value="">Any fee status</option>
          {FEE_FILTERS.map((f) => (
            <option key={f.value} value={f.value}>
              {f.label}
            </option>
          ))}
        </select>
        <Button type="submit" variant="secondary">
          Filter
        </Button>
        {(q || classId || fee) && (
          <Link href="/admin/students" className="text-sm text-slate-500 hover:text-slate-800">
            Clear
          </Link>
        )}
      </form>
      <p className="text-sm text-slate-500">
        {students.length} student{students.length === 1 ? "" : "s"} · fee status for {settings.currentTerm}
      </p>
      {students.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Admission no.</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Class</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Fees</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono">
                    <Link href={`/admin/students/${s.id}`} className="text-indigo-700 hover:underline">
                      {s.admissionNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{fullName(s)}</td>
                  <td className="px-4 py-3">{s.class.name}</td>
                  <td className="px-4 py-3">{ageOn(s.dateOfBirth)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={s.fee.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
