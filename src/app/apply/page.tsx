import type { Metadata } from "next";
import { connection } from "next/server";
import { PublicHeader } from "@/components/PublicHeader";
import { Alert } from "@/components/ui";
import { listClasses } from "@/server/settings";
import { ApplicationForm } from "./ApplicationForm";

export const metadata: Metadata = { title: "Apply" };

export default async function ApplyPage() {
  await connection();
  const classes = await listClasses();
  return (
    <>
      <PublicHeader />
      <main className="mx-auto w-full max-w-3xl px-4 py-10">
        <h1 className="text-3xl font-bold text-slate-900">Admission application</h1>
        <p className="mt-2 text-slate-600">Fields marked * are required.</p>
        <div className="mt-8">
          {classes.length === 0 ? (
            <Alert tone="info">Applications are not open yet. Please check back later.</Alert>
          ) : (
            <ApplicationForm classes={classes.map((c) => ({ id: c.id, name: c.name }))} />
          )}
        </div>
      </main>
    </>
  );
}
