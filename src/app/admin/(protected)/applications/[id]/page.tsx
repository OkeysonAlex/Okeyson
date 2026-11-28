import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactList, DetailList, MedicalDetails } from "@/components/Details";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui";
import { formatDate, fullName, genderLabel } from "@/lib/format";
import { getApplication } from "@/server/applications";
import { requireAdmin } from "@/server/auth";
import { ageOn } from "@/server/domain";
import { listClasses } from "@/server/settings";
import { ReviewForms } from "./ReviewForms";

export const metadata: Metadata = { title: "Application" };

export default async function ApplicationPage({ params }: PageProps<"/admin/applications/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const app = await getApplication(id);
  if (!app) notFound();
  const classes = app.status === "PENDING" ? await listClasses() : [];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link href={`/admin/applications?status=${app.status}`} className="text-sm text-slate-500 hover:text-slate-800">
          ← Applications
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold">{fullName(app)}</h1>
          <StatusBadge status={app.status} />
        </div>
        <p className="font-mono text-sm text-slate-500">{app.reference}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card title="Student">
            <DetailList
              items={[
                ["Full name", fullName(app)],
                ["Date of birth", `${formatDate(app.dateOfBirth)} (age ${ageOn(app.dateOfBirth)})`],
                ["Gender", genderLabel(app.gender)],
                ["Class requested", app.requestedClass.name],
                ["Submitted", formatDate(app.createdAt)],
                [
                  "Birth certificate",
                  <a key="bc" href={`/api/files/${app.birthCertificateId}`} target="_blank" rel="noreferrer" className="text-indigo-700 hover:underline">
                    View birth certificate ↗
                  </a>,
                ],
              ]}
            />
          </Card>
          <Card title="Emergency contacts">
            <ContactList contacts={app.contacts} />
          </Card>
          <Card title="Medical information">
            <MedicalDetails m={app} />
          </Card>
        </div>

        <Card title={app.status === "PENDING" ? "Review" : "Decision"} className="h-fit">
          {app.status === "PENDING" ? (
            <ReviewForms
              applicationId={app.id}
              requestedClassId={app.requestedClassId}
              classes={classes.map((c) => ({ id: c.id, name: c.name }))}
            />
          ) : (
            <div className="flex flex-col gap-2 text-sm">
              <p>
                <StatusBadge status={app.status} /> by {app.reviewedBy?.name ?? "—"} on {formatDate(app.reviewedAt)}
              </p>
              {app.rejectionReason && <p className="whitespace-pre-wrap text-slate-700">Reason: {app.rejectionReason}</p>}
              {app.student && (
                <Link href={`/admin/students/${app.student.id}`} className="text-indigo-700 hover:underline">
                  View student {app.student.admissionNumber} →
                </Link>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
