import Link from "next/link";
import { SCHOOL_NAME } from "@/lib/school";

export function PublicHeader() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
        <Link href="/" className="text-lg font-semibold text-indigo-700">
          {SCHOOL_NAME}
        </Link>
        <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-800">
          Staff login
        </Link>
      </div>
    </header>
  );
}
