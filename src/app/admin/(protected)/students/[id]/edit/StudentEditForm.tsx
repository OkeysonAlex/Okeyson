"use client";

import Link from "next/link";
import { useState } from "react";
import { Alert, Button, Card, Field, inputClass } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { saveStudent } from "../actions";

type Contact = { name: string; relationship: string; phone: string; email: string };

export type StudentFormValues = {
  id: string;
  firstName: string;
  lastName: string;
  otherNames: string;
  dateOfBirth: string;
  gender: string;
  classId: string;
  allergies: string;
  conditions: string;
  medications: string;
  doctorName: string;
  doctorPhone: string;
  contacts: Contact[];
};

let nextKey = 1000;

export function StudentEditForm({ values, classes }: { values: StudentFormValues; classes: { id: string; name: string }[] }) {
  const { state, onSubmit, pending, errors } = useFormAction(saveStudent, {}, { resetOnSuccess: false });
  const [contacts, setContacts] = useState(() => values.contacts.map((c, i) => ({ key: i, ...c })));
  const err = (n: string) => errors[n];

  const text = (name: keyof StudentFormValues, label: string, opts: { required?: boolean; type?: string } = {}) => (
    <Field label={label} htmlFor={name} error={err(name)} required={opts.required}>
      <input id={name} name={name} type={opts.type ?? "text"} defaultValue={values[name] as string} className={inputClass} aria-invalid={err(name) ? true : undefined} />
    </Field>
  );

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      <input type="hidden" name="studentId" value={values.id} />
      {state.message && <Alert>{state.message}</Alert>}

      <Card title="Student">
        <div className="grid gap-4 sm:grid-cols-2">
          {text("firstName", "First name", { required: true })}
          {text("lastName", "Last name", { required: true })}
          {text("otherNames", "Other names")}
          {text("dateOfBirth", "Date of birth", { required: true, type: "date" })}
          <Field label="Gender" htmlFor="gender" error={err("gender")} required>
            <select id="gender" name="gender" defaultValue={values.gender} className={inputClass}>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </Field>
          <Field label="Class" htmlFor="classId" error={err("classId")} required>
            <select id="classId" name="classId" defaultValue={values.classId} className={inputClass}>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Emergency contacts">
        {err("contacts") && <p className="mb-3 text-sm text-red-600">{err("contacts")}</p>}
        <div className="flex flex-col gap-5">
          {contacts.map((c, i) => (
            <fieldset key={c.key} className="rounded-md border border-slate-200 p-4">
              <legend className="px-1 text-sm font-medium text-slate-600">Contact {i + 1}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ["name", "Full name", true],
                    ["relationship", "Relationship", true],
                    ["phone", "Phone", true],
                    ["email", "Email", false],
                  ] as const
                ).map(([field, label, required]) => (
                  <Field key={field} label={label} htmlFor={`c${c.key}-${field}`} error={err(`contacts.${i}.${field}`)} required={required}>
                    <input id={`c${c.key}-${field}`} name={`contacts.${i}.${field}`} defaultValue={c[field]} className={inputClass} />
                  </Field>
                ))}
              </div>
              {contacts.length > 1 && (
                <Button type="button" variant="ghost" className="mt-3" onClick={() => setContacts((cs) => cs.filter((x) => x.key !== c.key))}>
                  Remove contact
                </Button>
              )}
            </fieldset>
          ))}
        </div>
        {contacts.length < 5 && (
          <Button
            type="button"
            variant="secondary"
            className="mt-4"
            onClick={() => setContacts((cs) => [...cs, { key: nextKey++, name: "", relationship: "", phone: "", email: "" }])}
          >
            + Add another contact
          </Button>
        )}
      </Card>

      <Card title="Medical information">
        <div className="grid gap-4 sm:grid-cols-2">
          {(["allergies", "conditions", "medications"] as const).map((f) => (
            <Field key={f} label={{ allergies: "Allergies", conditions: "Medical conditions", medications: "Current medications" }[f]} htmlFor={f} error={err(f)} className="sm:col-span-2">
              <textarea id={f} name={f} rows={2} defaultValue={values[f]} className={inputClass} />
            </Field>
          ))}
          {text("doctorName", "Doctor's name")}
          {text("doctorPhone", "Doctor's phone", { type: "tel" })}
        </div>
      </Card>

      <div className="flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Link href={`/admin/students/${values.id}`} className="inline-flex items-center rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100">
          Cancel
        </Link>
      </div>
    </form>
  );
}
