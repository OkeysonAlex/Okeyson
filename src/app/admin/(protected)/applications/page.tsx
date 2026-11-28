import type { Metadata } from "next";
import Link from "next/link";
import { StatusBadge } from "@/components/StatusBadge";
import { formatDate, fullName } from "@/lib/format";
import { type ApplicationStatus, listApplications } from "@/server/applications";
import { requireAdmin } from "@/server/auth";
import { ageOn } from "@/server/domain";

export const metadata: Metadata = { title: "Applications" };

const TABS: { status: ApplicationStatus; label: string }[] = [
  { status: "PENDING", label: "Pending" },
  { status: "APPROVED", label: "Approved" },
  { status: "REJECTED", label: "Rejected" },
];

export default async function ApplicationsPage({ searchParams }: PageProps<"/admin/applications">) {
  await requireAdmin();
  const { status: raw } = await searchParams;
  const status = TABS.find((t) => t.status === raw)?.status ?? "PENDING";
  const apps = await listApplications(status);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Applications</h1>
      <div className="flex gap-2 border-b border-slate-200">
        {TABS.map((t) => (
          <Link
            key={t.status}
            href={`/admin/applications?status=${t.status}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${t.status === status ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {apps.length === 0 ? (
        <p className="text-sm text-slate-500">No {status.toLowerCase()} applications.</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Reference</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Age</th>
                <th className="px-4 py-3">Class requested</th>
                <th className="px-4 py-3">Submitted</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {apps.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono">
                    <Link href={`/admin/applications/${a.id}`} className="text-indigo-700 hover:underline">
                      {a.reference}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{fullName(a)}</td>
                  <td className="px-4 py-3">{ageOn(a.dateOfBirth)}</td>
                  <td className="px-4 py-3">{a.requestedClass.name}</td>
                  <td className="px-4 py-3">{formatDate(a.createdAt)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={a.status} />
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
