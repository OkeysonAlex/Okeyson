import Link from "next/link";
import { requireAdmin } from "@/server/auth";
import { SCHOOL_NAME } from "@/lib/school";
import { logout } from "../login/actions";
import { AdminNav } from "./AdminNav";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-6">
            <Link href="/admin" className="font-semibold text-indigo-700">
              {SCHOOL_NAME} <span className="font-normal text-slate-400">admin</span>
            </Link>
            <AdminNav />
          </div>
          <form action={logout} className="flex items-center gap-3 text-sm text-slate-600">
            <span>{admin.name}</span>
            <button type="submit" className="rounded-md px-2 py-1 hover:bg-slate-100">
              Log out
            </button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
