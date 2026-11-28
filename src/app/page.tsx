import Link from "next/link";
import { PublicHeader } from "@/components/PublicHeader";
import { SCHOOL_NAME } from "@/lib/school";

export default function Home() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col justify-center gap-8 px-4 py-16">
        <div className="max-w-2xl">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">Admissions are open at {SCHOOL_NAME}</h1>
          <p className="mt-4 text-lg text-slate-600">
            Apply online in about 10 minutes. You&apos;ll need the student&apos;s details, at least one emergency
            contact, any medical information, and a scan or photo of the birth certificate (PDF, JPG or PNG, up to
            5 MB).
          </p>
          <Link
            href="/apply"
            className="mt-8 inline-flex rounded-md bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700"
          >
            Apply now
          </Link>
        </div>
        <ol className="grid gap-4 text-sm text-slate-600 sm:grid-cols-3">
          {[
            ["1. Apply", "Fill in the form and upload the birth certificate."],
            ["2. Review", "The school reviews your application."],
            ["3. Enrol", "Once approved, the student gets an admission number."],
          ].map(([title, body]) => (
            <li key={title} className="rounded-lg border border-slate-200 bg-white p-4">
              <p className="font-semibold text-slate-800">{title}</p>
              <p className="mt-1">{body}</p>
            </li>
          ))}
        </ol>
      </main>
    </>
  );
}
