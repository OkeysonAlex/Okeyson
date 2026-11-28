import type { ReactNode } from "react";

export function DetailList({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt>
          <dd className="mt-0.5 whitespace-pre-wrap text-slate-900">{value || <span className="text-slate-400">—</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

type Contact = { id: string; name: string; relationship: string; phone: string; email: string | null };

export function ContactList({ contacts }: { contacts: Contact[] }) {
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {contacts.map((c) => (
        <li key={c.id} className="rounded-md border border-slate-200 p-3 text-sm">
          <p className="font-medium text-slate-900">
            {c.name} <span className="font-normal text-slate-500">({c.relationship})</span>
          </p>
          <p className="mt-1">
            <a href={`tel:${c.phone}`} className="text-indigo-700 hover:underline">
              {c.phone}
            </a>
          </p>
          {c.email && <p className="text-slate-600">{c.email}</p>}
        </li>
      ))}
    </ul>
  );
}

type Medical = {
  allergies: string | null;
  conditions: string | null;
  medications: string | null;
  doctorName: string | null;
  doctorPhone: string | null;
};

export function MedicalDetails({ m }: { m: Medical }) {
  const none = !m.allergies && !m.conditions && !m.medications && !m.doctorName && !m.doctorPhone;
  if (none) return <p className="text-sm text-slate-500">No known medical issues.</p>;
  return (
    <DetailList
      items={[
        ["Allergies", m.allergies],
        ["Medical conditions", m.conditions],
        ["Medications", m.medications],
        ["Doctor", [m.doctorName, m.doctorPhone].filter(Boolean).join(" · ")],
      ]}
    />
  );
}
