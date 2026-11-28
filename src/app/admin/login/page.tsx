import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { currentAdmin } from "@/server/auth";
import { SCHOOL_NAME } from "@/lib/school";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Staff login" };

export default async function LoginPage() {
  if (await currentAdmin()) redirect("/admin");
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-sm font-medium text-indigo-700">{SCHOOL_NAME}</p>
        <h1 className="mb-6 text-2xl font-bold text-slate-900">Staff login</h1>
        <LoginForm />
      </div>
    </main>
  );
}
