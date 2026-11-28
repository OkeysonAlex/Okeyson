import type { Metadata } from "next";
import Link from "next/link";
import { Card } from "@/components/ui";
import { formatDate, fullName } from "@/lib/format";
import { listApplications } from "@/server/applications";
import { requireAdmin } from "@/server/auth";
import { getSettings } from "@/server/settings";
import { getDashboardCounts } from "@/server/students";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const admin = await requireAdmin();
  const [counts, pending, settings] = await Promise.all([getDashboardCounts(), listApplications("PENDING"), getSettings()]);

  const stats = [
    { label: "Pending applications", value: counts.pendingApplications, href: "/admin/applications?status=PENDING" },
    { label: "Enrolled students", value: counts.students, href: "/admin/students" },
    { label: `Unpaid · ${settings.currentTerm}`, value: counts.unpaidThisTerm, href: "/admin/students?fee=UNPAID" },
  ];

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-bold">Welcome, {admin.name}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm hover:border-indigo-300">
            <p className="text-sm text-slate-500">{s.label}</p>
            <p className="mt-1 text-3xl font-bold text-slate-900">{s.value}</p>
          </Link>
        ))}
      </div>
      <Card
        title="Newest pending applications"
        actions={
          <Link href="/admin/applications" className="text-sm text-indigo-700 hover:underline">
            View all
          </Link>
        }
      >
        {pending.length === 0 ? (
          <p className="text-sm text-slate-500">Nothing waiting for review.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {pending.slice(0, 5).map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2 text-sm">
                <Link href={`/admin/applications/${a.id}`} className="font-medium text-indigo-700 hover:underline">
                  {fullName(a)}
                </Link>
                <span className="text-slate-500">
                  {a.requestedClass.name} · {formatDate(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
