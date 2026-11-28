import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ContactList, DetailList, MedicalDetails } from "@/components/Details";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui";
import { formatDate, fullName, genderLabel, toDateInput } from "@/lib/format";
import { requireAdmin } from "@/server/auth";
import { ageOn, feeStatus, formatMoney } from "@/server/domain";
import { listTerms } from "@/server/ledger";
import { getSettings, listItemTypes } from "@/server/settings";
import { getStudent } from "@/server/students";
import { type ItemRow, ItemsSection, type PaymentRow, PaymentsSection } from "./Ledger";

export const metadata: Metadata = { title: "Student" };

export default async function StudentPage({ params }: PageProps<"/admin/students/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const [student, settings, itemTypes, terms] = await Promise.all([getStudent(id), getSettings(), listItemTypes(), listTerms()]);
  if (!student) notFound();

  const { currentTerm, currency } = settings;
  const fee = feeStatus(student.payments, currentTerm, student.class.feePerTerm);
  const money = (n: number) => formatMoney(n, currency);

  const payments: PaymentRow[] = student.payments.map((p) => ({
    id: p.id,
    term: p.term,
    amount: money(p.amount),
    amountInput: (p.amount / 100).toFixed(2),
    datePaid: toDateInput(p.datePaid),
    datePaidLabel: formatDate(p.datePaid),
    receiptNumber: p.receiptNumber,
    note: p.note ?? "",
    recordedBy: p.recordedBy.name,
    voided: p.voidedAt !== null,
    voidReason: p.voidReason ?? "",
  }));

  const items: ItemRow[] = student.items.map((i) => ({
    id: i.id,
    itemTypeId: i.itemTypeId,
    itemName: i.itemType.name,
    quantity: i.quantity,
    dateGiven: toDateInput(i.dateGiven),
    dateGivenLabel: formatDate(i.dateGiven),
    note: i.note ?? "",
    recordedBy: i.recordedBy.name,
    voided: i.voidedAt !== null,
    voidReason: i.voidReason ?? "",
  }));

  return (
    <div className="flex flex-col gap-6">
      <Link href="/admin/students" className="text-sm text-slate-500 hover:text-slate-800">
        ← Students
      </Link>

      <section className="flex flex-wrap items-start justify-between gap-6 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold">{fullName(student)}</h1>
          <p className="mt-1 text-sm text-slate-600">
            <span className="font-mono" data-testid="admission-number">
              {student.admissionNumber}
            </span>{" "}
            · {student.class.name} · Age {ageOn(student.dateOfBirth)}
          </p>
          <Link href={`/admin/students/${student.id}/edit`} className="mt-3 inline-block text-sm text-indigo-700 hover:underline">
            Edit details
          </Link>
        </div>
        <div className="text-right">
          <p className="text-xs uppercase tracking-wide text-slate-500">{currentTerm} fees</p>
          <div className="mt-1" data-testid="fee-status">
            <StatusBadge status={fee.status} />
          </div>
          <p className="mt-2 text-sm text-slate-600">
            Paid {money(fee.paid)} of {money(student.class.feePerTerm)}
          </p>
          {fee.balance > 0 && <p className="text-sm font-medium text-slate-900">Balance {money(fee.balance)}</p>}
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Details">
          <DetailList
            items={[
              ["Date of birth", formatDate(student.dateOfBirth)],
              ["Gender", genderLabel(student.gender)],
              ["Enrolled", formatDate(student.enrolledAt)],
              [
                "Application",
                <Link key="app" href={`/admin/applications/${student.application.id}`} className="font-mono text-indigo-700 hover:underline">
                  {student.application.reference}
                </Link>,
              ],
              [
                "Birth certificate",
                <a key="bc" href={`/api/files/${student.birthCertificateId}`} target="_blank" rel="noreferrer" className="text-indigo-700 hover:underline">
                  View ↗
                </a>,
              ],
            ]}
          />
        </Card>
        <Card title="Medical information">
          <MedicalDetails m={student} />
        </Card>
      </div>

      <Card title="Emergency contacts">
        <ContactList contacts={student.contacts} />
      </Card>

      <Card title="Fee payments">
        <PaymentsSection studentId={student.id} rows={payments} terms={terms} />
      </Card>

      <Card title="Items given">
        <ItemsSection studentId={student.id} rows={items} itemTypes={itemTypes.map((t) => ({ id: t.id, name: t.name }))} />
      </Card>
    </div>
  );
}
