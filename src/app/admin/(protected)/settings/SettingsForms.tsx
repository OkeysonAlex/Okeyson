"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { type FormState, useFormAction } from "@/components/useFormAction";
import {
  addAdmin,
  addClass,
  addItemType,
  editClass,
  editItemType,
  resetPassword,
  saveGeneral,
  setAdminStatus,
} from "./actions";

type Action = (p: FormState, fd: FormData) => Promise<FormState>;

function Message({ state }: { state: FormState }) {
  if (!state.message) return null;
  return <Alert tone={state.ok ? "success" : "error"}>{state.message}</Alert>;
}

export function GeneralForm({ currentTerm, currency }: { currentTerm: string; currency: string }) {
  const { state, onSubmit, pending, errors } = useFormAction(saveGeneral, {}, { resetOnSuccess: false });
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Message state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Current term" htmlFor="currentTerm" error={errors.currentTerm} hint="Fee status is worked out for this term. Changing it starts a new term: payments keep the term they were recorded under.">
          <input id="currentTerm" name="currentTerm" defaultValue={currentTerm} className={inputClass} />
        </Field>
        <Field label="Currency symbol" htmlFor="currency" error={errors.currency} hint="e.g. ₦, $, £, KSh">
          <input id="currency" name="currency" defaultValue={currency} className={inputClass} />
        </Field>
      </div>
      <div>
        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </div>
    </form>
  );
}

type NamedRow = { id: string; name: string; active: boolean; fee?: string; feeInput?: string };

function EditRow({ row, action, withFee, onClose }: { row: NamedRow; action: Action; withFee: boolean; onClose: () => void }) {
  const { state, onSubmit, pending, errors } = useFormAction(action, {}, { resetOnSuccess: false });
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);
  return (
    <form onSubmit={onSubmit} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="id" value={row.id} />
      <div>
        <input name="name" defaultValue={row.name} aria-label="Name" className={inputClass} />
        {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
      </div>
      {withFee && (
        <div>
          <input name="feePerTerm" defaultValue={row.feeInput} aria-label="Fee per term" className={inputClass} />
          {errors.feePerTerm && <p className="text-xs text-red-600">{errors.feePerTerm}</p>}
        </div>
      )}
      <label className="flex items-center gap-1 self-center text-sm">
        <input type="checkbox" name="active" defaultChecked={row.active} /> Active
      </label>
      <Button type="submit" disabled={pending}>
        Save
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        Cancel
      </Button>
      {state.message && !state.ok && <p className="w-full text-xs text-red-600">{state.message}</p>}
    </form>
  );
}

function NamedList({
  rows,
  withFee,
  addAction,
  editAction,
  addLabel,
  namePlaceholder,
}: {
  rows: NamedRow[];
  withFee: boolean;
  addAction: Action;
  editAction: Action;
  addLabel: string;
  namePlaceholder: string;
}) {
  const { formRef, state, onSubmit, pending, errors } = useFormAction(addAction, {});
  const [editing, setEditing] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-4">
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">None yet.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              {editing === r.id ? (
                <EditRow row={r} action={editAction} withFee={withFee} onClose={() => setEditing(null)} />
              ) : (
                <>
                  <span className={r.active ? "" : "text-slate-400"}>
                    <span className="font-medium">{r.name}</span>
                    {withFee && <span className="ml-3 text-slate-600">{r.fee} per term</span>}
                    {!r.active && <span className="ml-2 text-xs">(inactive)</span>}
                  </span>
                  <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setEditing(r.id)}>
                    Edit
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-wrap items-start gap-2 border-t border-slate-200 pt-4">
        <div>
          <input name="name" placeholder={namePlaceholder} aria-label="Name" className={inputClass} />
          {errors.name && <p className="text-xs text-red-600">{errors.name}</p>}
        </div>
        {withFee && (
          <div>
            <input name="feePerTerm" placeholder="Fee per term, e.g. 50,000" aria-label="Fee per term" className={inputClass} />
            {errors.feePerTerm && <p className="text-xs text-red-600">{errors.feePerTerm}</p>}
          </div>
        )}
        <Button type="submit" variant="secondary" disabled={pending}>
          {addLabel}
        </Button>
        {state.message && !state.ok && <p className="w-full text-xs text-red-600">{state.message}</p>}
      </form>
    </div>
  );
}

export function ClassesSection({ rows }: { rows: NamedRow[] }) {
  return <NamedList rows={rows} withFee addAction={addClass} editAction={editClass} addLabel="Add class" namePlaceholder="Class name, e.g. Primary 1" />;
}

export function ItemTypesSection({ rows }: { rows: NamedRow[] }) {
  return <NamedList rows={rows} withFee={false} addAction={addItemType} editAction={editItemType} addLabel="Add item" namePlaceholder="Item, e.g. Uniform" />;
}

type AdminRow = { id: string; name: string; email: string; active: boolean; isMe: boolean };

function AdminRowView({ a }: { a: AdminRow }) {
  const status = useFormAction(setAdminStatus, {}, { resetOnSuccess: false });
  const pw = useFormAction(resetPassword, {});
  const { formRef: pwRef, ...pwForm } = pw;
  const [resetting, setResetting] = useState(false);
  return (
    <li className="flex flex-col gap-2 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={a.active ? "" : "text-slate-400"}>
          <span className="font-medium">{a.name}</span> <span className="text-slate-500">{a.email}</span>
          {a.isMe && <span className="ml-2 text-xs text-indigo-700">(you)</span>}
          {!a.active && <span className="ml-2 text-xs">(deactivated)</span>}
        </span>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setResetting((r) => !r)}>
            Reset password
          </Button>
          {!a.isMe && (
            <form onSubmit={status.onSubmit}>
              <input type="hidden" name="id" value={a.id} />
              {!a.active && <input type="hidden" name="active" value="on" />}
              <Button type="submit" variant="ghost" className={`px-2 py-1 ${a.active ? "text-red-700" : ""}`} disabled={status.pending}>
                {a.active ? "Deactivate" : "Reactivate"}
              </Button>
            </form>
          )}
        </div>
      </div>
      {status.state.message && !status.state.ok && <p className="text-xs text-red-600">{status.state.message}</p>}
      {resetting && (
        <form ref={pwRef} onSubmit={pwForm.onSubmit} className="flex flex-wrap items-start gap-2">
          <input type="hidden" name="id" value={a.id} />
          <div>
            <input name="password" type="password" placeholder="New password (8+ characters)" aria-label="New password" autoComplete="new-password" className={inputClass} />
            {pwForm.errors.password && <p className="text-xs text-red-600">{pwForm.errors.password}</p>}
          </div>
          <Button type="submit" variant="secondary" disabled={pwForm.pending}>
            Set password
          </Button>
          {pwForm.state.ok && <p className="self-center text-xs text-green-700">Password updated</p>}
        </form>
      )}
    </li>
  );
}

export function AdminsSection({ admins }: { admins: AdminRow[] }) {
  const { formRef, state, onSubmit, pending, errors } = useFormAction(addAdmin, {});
  return (
    <div className="flex flex-col gap-4">
      <ul className="divide-y divide-slate-100">
        {admins.map((a) => (
          <AdminRowView key={a.id} a={a} />
        ))}
      </ul>
      <form ref={formRef} onSubmit={onSubmit} className="flex flex-col gap-3 border-t border-slate-200 pt-4">
        <p className="text-sm font-medium text-slate-700">Add an admin</p>
        {state.message && !state.ok && <Alert>{state.message}</Alert>}
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Name" htmlFor="admin-name" error={errors.name}>
            <input id="admin-name" name="name" className={inputClass} />
          </Field>
          <Field label="Email" htmlFor="admin-email" error={errors.email}>
            <input id="admin-email" name="email" type="email" className={inputClass} />
          </Field>
          <Field label="Password" htmlFor="admin-password" error={errors.password}>
            <input id="admin-password" name="password" type="password" autoComplete="new-password" className={inputClass} />
          </Field>
        </div>
        <div>
          <Button type="submit" variant="secondary" disabled={pending}>
            Add admin
          </Button>
        </div>
      </form>
    </div>
  );
}
