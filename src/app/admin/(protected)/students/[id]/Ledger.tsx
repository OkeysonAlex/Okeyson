"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { type FormState, useFormAction } from "@/components/useFormAction";
import { todayIn } from "@/lib/format";
import { SCHOOL_TIME_ZONE } from "@/lib/school";
import { addItem, addPayment, cancelItem, cancelPayment, editItem, editPayment } from "./actions";

type Action = (prev: FormState, fd: FormData) => Promise<FormState>;

export type PaymentRow = {
  id: string;
  term: string;
  amount: string; // formatted for display
  amountInput: string; // e.g. "1500.00" for the edit form
  datePaid: string; // YYYY-MM-DD
  datePaidLabel: string;
  receiptNumber: string;
  note: string;
  recordedBy: string;
  voided: boolean;
  voidReason: string;
};

export type ItemRow = {
  id: string;
  itemTypeId: string;
  itemName: string;
  quantity: number;
  dateGiven: string;
  dateGivenLabel: string;
  note: string;
  recordedBy: string;
  voided: boolean;
  voidReason: string;
};

/** A small form that calls `onDone` after a successful submit. */
function useEntryForm(action: Action, onDone?: () => void) {
  const form = useFormAction(action, {});
  const { ok } = form.state;
  useEffect(() => {
    if (ok) onDone?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.state]);
  return form;
}

function VoidForm({ action, studentId, entryId, onClose }: { action: Action; studentId: string; entryId: string; onClose: () => void }) {
  const f = useEntryForm(action, onClose);
  return (
    <form onSubmit={f.onSubmit} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="entryId" value={entryId} />
      <div className="min-w-48 flex-1">
        <input name="reason" placeholder="Reason for voiding" aria-label="Reason for voiding" className={inputClass} autoFocus />
        {(f.errors.reason || f.state.message) && <p className="mt-1 text-xs text-red-600">{f.errors.reason ?? f.state.message}</p>}
      </div>
      <Button type="submit" variant="danger" disabled={f.pending}>
        Void
      </Button>
      <Button type="button" variant="ghost" onClick={onClose}>
        Cancel
      </Button>
    </form>
  );
}

function PaymentFields({ f, defaults, terms }: { f: { errors: Record<string, string> }; defaults?: PaymentRow; terms: string[] }) {
  const today = todayIn(SCHOOL_TIME_ZONE);
  const id = defaults ? `p-${defaults.id}` : "p-new";
  return (
    <div className="grid gap-3 sm:grid-cols-5">
      <Field label="Term" htmlFor={`${id}-term`} error={f.errors.term}>
        <select id={`${id}-term`} name="term" defaultValue={defaults?.term ?? terms[0]} className={inputClass}>
          {terms.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Amount" htmlFor={`${id}-amount`} error={f.errors.amount}>
        <input id={`${id}-amount`} name="amount" inputMode="decimal" defaultValue={defaults?.amountInput} placeholder="0.00" className={inputClass} />
      </Field>
      <Field label="Date paid" htmlFor={`${id}-date`} error={f.errors.datePaid}>
        <input id={`${id}-date`} name="datePaid" type="date" defaultValue={defaults?.datePaid ?? today} className={inputClass} />
      </Field>
      <Field label="Receipt no." htmlFor={`${id}-receipt`} error={f.errors.receiptNumber}>
        <input id={`${id}-receipt`} name="receiptNumber" defaultValue={defaults?.receiptNumber} className={inputClass} />
      </Field>
      <Field label="Note" htmlFor={`${id}-note`} error={f.errors.note}>
        <input id={`${id}-note`} name="note" defaultValue={defaults?.note} className={inputClass} />
      </Field>
    </div>
  );
}

function EditPaymentForm({ row, studentId, terms, onClose }: { row: PaymentRow; studentId: string; terms: string[]; onClose: () => void }) {
  const f = useEntryForm(editPayment, onClose);
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="entryId" value={row.id} />
      {f.state.message && <Alert>{f.state.message}</Alert>}
      <PaymentFields f={f} defaults={row} terms={terms} />
      <div className="flex gap-2">
        <Button type="submit" disabled={f.pending}>
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function RowActions({ onEdit, onVoid }: { onEdit: () => void; onVoid: () => void }) {
  return (
    <div className="flex justify-end gap-1">
      <Button type="button" variant="ghost" className="px-2 py-1" onClick={onEdit}>
        Edit
      </Button>
      <Button type="button" variant="ghost" className="px-2 py-1 text-red-700" onClick={onVoid}>
        Void
      </Button>
    </div>
  );
}

export function PaymentsSection({ studentId, rows, terms }: { studentId: string; rows: PaymentRow[]; terms: string[] }) {
  const { formRef, ...add } = useFormAction(addPayment, {});
  const [open, setOpen] = useState<{ id: string; mode: "edit" | "void" } | null>(null);

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={add.onSubmit} ref={formRef} className="flex flex-col gap-3 rounded-md bg-slate-50 p-4">
        <input type="hidden" name="studentId" value={studentId} />
        <p className="text-sm font-medium text-slate-700">Record a payment</p>
        {add.state.message && <Alert>{add.state.message}</Alert>}
        <PaymentFields f={add} terms={terms} />
        <div>
          <Button type="submit" disabled={add.pending}>
            {add.pending ? "Saving…" : "Add payment"}
          </Button>
        </div>
      </form>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No payments recorded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Term</th>
                <th className="py-2 pr-3 text-right">Amount</th>
                <th className="py-2 pr-3">Receipt</th>
                <th className="py-2 pr-3">Note</th>
                <th className="py-2 pr-3">By</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) =>
                open?.id === r.id && open.mode === "edit" ? (
                  <tr key={r.id}>
                    <td colSpan={7} className="py-3">
                      <EditPaymentForm row={r} studentId={studentId} terms={terms} onClose={() => setOpen(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id} className={r.voided ? "text-slate-400" : ""} data-testid="payment-row">
                    <td className={`py-2 pr-3 ${r.voided ? "line-through" : ""}`}>{r.datePaidLabel}</td>
                    <td className={`py-2 pr-3 ${r.voided ? "line-through" : ""}`}>{r.term}</td>
                    <td className={`py-2 pr-3 text-right font-medium ${r.voided ? "line-through" : ""}`}>{r.amount}</td>
                    <td className={`py-2 pr-3 ${r.voided ? "line-through" : ""}`}>{r.receiptNumber}</td>
                    <td className="py-2 pr-3">{r.voided ? <span className="text-red-700">Voided: {r.voidReason}</span> : r.note}</td>
                    <td className="py-2 pr-3">{r.recordedBy}</td>
                    <td className="py-2">
                      {!r.voided &&
                        (open?.id === r.id && open.mode === "void" ? (
                          <VoidForm action={cancelPayment} studentId={studentId} entryId={r.id} onClose={() => setOpen(null)} />
                        ) : (
                          <RowActions onEdit={() => setOpen({ id: r.id, mode: "edit" })} onVoid={() => setOpen({ id: r.id, mode: "void" })} />
                        ))}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ItemFields({ f, defaults, itemTypes }: { f: { errors: Record<string, string> }; defaults?: ItemRow; itemTypes: { id: string; name: string }[] }) {
  const today = todayIn(SCHOOL_TIME_ZONE);
  const id = defaults ? `i-${defaults.id}` : "i-new";
  const options = defaults && !itemTypes.some((t) => t.id === defaults.itemTypeId)
    ? [{ id: defaults.itemTypeId, name: defaults.itemName }, ...itemTypes]
    : itemTypes;
  return (
    <div className="grid gap-3 sm:grid-cols-4">
      <Field label="Item" htmlFor={`${id}-type`} error={f.errors.itemTypeId}>
        <select id={`${id}-type`} name="itemTypeId" defaultValue={defaults?.itemTypeId ?? ""} className={inputClass}>
          <option value="" disabled>
            Select…
          </option>
          {options.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Quantity" htmlFor={`${id}-qty`} error={f.errors.quantity}>
        <input id={`${id}-qty`} name="quantity" type="number" min={1} max={100} defaultValue={defaults?.quantity ?? 1} className={inputClass} />
      </Field>
      <Field label="Date given" htmlFor={`${id}-date`} error={f.errors.dateGiven}>
        <input id={`${id}-date`} name="dateGiven" type="date" defaultValue={defaults?.dateGiven ?? today} className={inputClass} />
      </Field>
      <Field label="Note" htmlFor={`${id}-note`} error={f.errors.note}>
        <input id={`${id}-note`} name="note" defaultValue={defaults?.note} className={inputClass} />
      </Field>
    </div>
  );
}

function EditItemForm({ row, studentId, itemTypes, onClose }: { row: ItemRow; studentId: string; itemTypes: { id: string; name: string }[]; onClose: () => void }) {
  const f = useEntryForm(editItem, onClose);
  return (
    <form onSubmit={f.onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="studentId" value={studentId} />
      <input type="hidden" name="entryId" value={row.id} />
      {f.state.message && <Alert>{f.state.message}</Alert>}
      <ItemFields f={f} defaults={row} itemTypes={itemTypes} />
      <div className="flex gap-2">
        <Button type="submit" disabled={f.pending}>
          Save
        </Button>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

export function ItemsSection({ studentId, rows, itemTypes }: { studentId: string; rows: ItemRow[]; itemTypes: { id: string; name: string }[] }) {
  const { formRef, ...add } = useFormAction(addItem, {});
  const [open, setOpen] = useState<{ id: string; mode: "edit" | "void" } | null>(null);

  return (
    <div className="flex flex-col gap-5">
      {itemTypes.length === 0 ? (
        <Alert tone="info">Add item types (e.g. Uniform, Textbooks) in Settings to start recording items.</Alert>
      ) : (
        <form onSubmit={add.onSubmit} ref={formRef} className="flex flex-col gap-3 rounded-md bg-slate-50 p-4">
          <input type="hidden" name="studentId" value={studentId} />
          <p className="text-sm font-medium text-slate-700">Record an item given</p>
          {add.state.message && <Alert>{add.state.message}</Alert>}
          <ItemFields f={add} itemTypes={itemTypes} />
          <div>
            <Button type="submit" disabled={add.pending}>
              {add.pending ? "Saving…" : "Add item"}
            </Button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">No items recorded yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Date</th>
                <th className="py-2 pr-3">Item</th>
                <th className="py-2 pr-3 text-right">Qty</th>
                <th className="py-2 pr-3">Note</th>
                <th className="py-2 pr-3">By</th>
                <th className="py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) =>
                open?.id === r.id && open.mode === "edit" ? (
                  <tr key={r.id}>
                    <td colSpan={6} className="py-3">
                      <EditItemForm row={r} studentId={studentId} itemTypes={itemTypes} onClose={() => setOpen(null)} />
                    </td>
                  </tr>
                ) : (
                  <tr key={r.id} className={r.voided ? "text-slate-400" : ""} data-testid="item-row">
                    <td className={`py-2 pr-3 ${r.voided ? "line-through" : ""}`}>{r.dateGivenLabel}</td>
                    <td className={`py-2 pr-3 ${r.voided ? "line-through" : ""}`}>{r.itemName}</td>
                    <td className={`py-2 pr-3 text-right ${r.voided ? "line-through" : ""}`}>{r.quantity}</td>
                    <td className="py-2 pr-3">{r.voided ? <span className="text-red-700">Voided: {r.voidReason}</span> : r.note}</td>
                    <td className="py-2 pr-3">{r.recordedBy}</td>
                    <td className="py-2">
                      {!r.voided &&
                        (open?.id === r.id && open.mode === "void" ? (
                          <VoidForm action={cancelItem} studentId={studentId} entryId={r.id} onClose={() => setOpen(null)} />
                        ) : (
                          <RowActions onEdit={() => setOpen({ id: r.id, mode: "edit" })} onVoid={() => setOpen({ id: r.id, mode: "void" })} />
                        ))}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
