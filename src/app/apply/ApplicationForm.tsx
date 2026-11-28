"use client";

import { useState } from "react";
import { Alert, Button, Card, Field, inputClass } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { submitApplication } from "./actions";

type ClassOption = { id: string; name: string };

const MAX_CONTACTS = 5;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

/** Checked in the browser so a large file is caught before it is uploaded. */
function checkFile(fd: FormData): Record<string, string> | null {
  const file = fd.get("birthCertificate");
  if (!(file instanceof File) || file.size === 0) return null; // the server reports a missing file
  if (file.size > MAX_FILE_BYTES) return { birthCertificate: "File must be 5 MB or smaller" };
  if (file.type && !ALLOWED_TYPES.includes(file.type)) return { birthCertificate: "File must be a PDF, JPG or PNG" };
  return null;
}
let nextKey = 1;

export function ApplicationForm({ classes }: { classes: ClassOption[] }) {
  const { state, onSubmit, pending, errors } = useFormAction(submitApplication, {}, { resetOnSuccess: false, beforeSubmit: checkFile });
  const [contactKeys, setContactKeys] = useState<number[]>([0]);
  const [noMedical, setNoMedical] = useState(false);
  const err = (name: string) => errors[name];
  const invalid = (name: string) => (errors[name] ? true : undefined);

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-6">
      {state.message && <Alert>{state.message}</Alert>}

      <Card title="Student">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" htmlFor="firstName" error={err("firstName")} required>
            <input id="firstName" name="firstName" className={inputClass} aria-invalid={invalid("firstName")} autoComplete="off" />
          </Field>
          <Field label="Last name" htmlFor="lastName" error={err("lastName")} required>
            <input id="lastName" name="lastName" className={inputClass} aria-invalid={invalid("lastName")} autoComplete="off" />
          </Field>
          <Field label="Other names" htmlFor="otherNames" error={err("otherNames")}>
            <input id="otherNames" name="otherNames" className={inputClass} autoComplete="off" />
          </Field>
          <Field label="Date of birth" htmlFor="dateOfBirth" error={err("dateOfBirth")} required>
            <input id="dateOfBirth" name="dateOfBirth" type="date" className={inputClass} aria-invalid={invalid("dateOfBirth")} />
          </Field>
          <Field label="Gender" htmlFor="gender" error={err("gender")} required>
            <select id="gender" name="gender" defaultValue="" className={inputClass} aria-invalid={invalid("gender")}>
              <option value="" disabled>
                Select…
              </option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
            </select>
          </Field>
          <Field label="Class applying for" htmlFor="requestedClassId" error={err("requestedClassId")} required>
            <select id="requestedClassId" name="requestedClassId" defaultValue="" className={inputClass} aria-invalid={invalid("requestedClassId")}>
              <option value="" disabled>
                Select…
              </option>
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
          {contactKeys.map((key, i) => (
            <fieldset key={key} className="rounded-md border border-slate-200 p-4">
              <legend className="px-1 text-sm font-medium text-slate-600">Contact {i + 1}</legend>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Full name" htmlFor={`c${key}-name`} error={err(`contacts.${i}.name`)} required>
                  <input id={`c${key}-name`} name={`contacts.${i}.name`} className={inputClass} aria-invalid={invalid(`contacts.${i}.name`)} />
                </Field>
                <Field label="Relationship to student" htmlFor={`c${key}-rel`} error={err(`contacts.${i}.relationship`)} required>
                  <input id={`c${key}-rel`} name={`contacts.${i}.relationship`} placeholder="e.g. Mother" className={inputClass} aria-invalid={invalid(`contacts.${i}.relationship`)} />
                </Field>
                <Field label="Phone" htmlFor={`c${key}-phone`} error={err(`contacts.${i}.phone`)} required>
                  <input id={`c${key}-phone`} name={`contacts.${i}.phone`} type="tel" className={inputClass} aria-invalid={invalid(`contacts.${i}.phone`)} />
                </Field>
                <Field label="Email" htmlFor={`c${key}-email`} error={err(`contacts.${i}.email`)}>
                  <input id={`c${key}-email`} name={`contacts.${i}.email`} type="email" className={inputClass} aria-invalid={invalid(`contacts.${i}.email`)} />
                </Field>
              </div>
              {contactKeys.length > 1 && (
                <Button type="button" variant="ghost" className="mt-3" onClick={() => setContactKeys((ks) => ks.filter((k) => k !== key))}>
                  Remove contact
                </Button>
              )}
            </fieldset>
          ))}
        </div>
        {contactKeys.length < MAX_CONTACTS && (
          <Button type="button" variant="secondary" className="mt-4" onClick={() => setContactKeys((ks) => [...ks, nextKey++])}>
            + Add another contact
          </Button>
        )}
      </Card>

      <Card title="Medical information">
        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" name="noMedical" checked={noMedical} onChange={(e) => setNoMedical(e.target.checked)} />
          No known medical issues
        </label>
        {!noMedical && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Allergies" htmlFor="allergies" error={err("allergies")} className="sm:col-span-2">
              <textarea id="allergies" name="allergies" rows={2} className={inputClass} />
            </Field>
            <Field label="Medical conditions" htmlFor="conditions" error={err("conditions")} className="sm:col-span-2">
              <textarea id="conditions" name="conditions" rows={2} className={inputClass} />
            </Field>
            <Field label="Current medications" htmlFor="medications" error={err("medications")} className="sm:col-span-2">
              <textarea id="medications" name="medications" rows={2} className={inputClass} />
            </Field>
            <Field label="Doctor's name" htmlFor="doctorName" error={err("doctorName")}>
              <input id="doctorName" name="doctorName" className={inputClass} />
            </Field>
            <Field label="Doctor's phone" htmlFor="doctorPhone" error={err("doctorPhone")}>
              <input id="doctorPhone" name="doctorPhone" type="tel" className={inputClass} aria-invalid={invalid("doctorPhone")} />
            </Field>
          </div>
        )}
      </Card>

      <Card title="Birth certificate">
        <Field label="Upload a scan or photo" htmlFor="birthCertificate" error={err("birthCertificate")} hint="PDF, JPG or PNG, up to 5 MB" required>
          <input
            id="birthCertificate"
            name="birthCertificate"
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-indigo-700"
            aria-invalid={invalid("birthCertificate")}
          />
        </Field>
      </Card>

      <Card title="Review and submit">
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name="confirm" required className="mt-1" />
          I confirm the information in this application is correct.
        </label>
        {err("confirm") && <p className="mt-2 text-xs text-red-600">{err("confirm")}</p>}
        <Button type="submit" disabled={pending} className="mt-4 w-full sm:w-auto">
          {pending ? "Submitting…" : "Submit application"}
        </Button>
      </Card>
    </form>
  );
}
