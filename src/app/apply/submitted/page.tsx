import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";

export const metadata: Metadata = { title: "Application received" };

export default async function SubmittedPage({ searchParams }: PageProps<"/apply/submitted">) {
  const { ref } = await searchParams;
  const reference = typeof ref === "string" ? ref : null;
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16 text-center">
        <h1 className="text-3xl font-bold text-slate-900">Application received</h1>
        <p className="mt-3 text-slate-600">Thank you. The school will review the application and contact you.</p>
        {reference && (
          <div className="mt-8 rounded-lg border-2 border-indigo-200 bg-white p-6">
            <p className="text-sm text-slate-500">Your application reference</p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-wide text-indigo-700" data-testid="reference">
              {reference}
            </p>
            <p className="mt-3 text-sm font-medium text-slate-700">Keep this reference number.</p>
          </div>
        )}
        <Link href="/" className="mt-8 inline-block text-sm text-indigo-700 hover:underline">
          Back to home
        </Link>
      </main>
    </>
  );
}
