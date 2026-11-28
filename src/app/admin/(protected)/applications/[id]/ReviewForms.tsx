"use client";

import { useState } from "react";
import { Alert, Button, Field, inputClass } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { approve, reject } from "./actions";

export function ReviewForms({
  applicationId,
  requestedClassId,
  classes,
}: {
  applicationId: string;
  requestedClassId: string;
  classes: { id: string; name: string }[];
}) {
  const approveForm = useFormAction(approve, {});
  const rejectForm = useFormAction(reject, {});
  const [rejecting, setRejecting] = useState(false);
  const defaultClass = classes.some((c) => c.id === requestedClassId) ? requestedClassId : "";
  const message = approveForm.state.message ?? rejectForm.state.message;

  return (
    <div className="flex flex-col gap-4">
      {message && <Alert>{message}</Alert>}
      <form onSubmit={approveForm.onSubmit} className="flex flex-col gap-3">
        <input type="hidden" name="applicationId" value={applicationId} />
        <Field label="Assign to class" htmlFor="classId" hint="Defaults to the class requested">
          <select id="classId" name="classId" defaultValue={defaultClass} required className={inputClass}>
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
        <Button type="submit" disabled={approveForm.pending}>
          {approveForm.pending ? "Approving…" : "Approve and enrol"}
        </Button>
      </form>

      {!rejecting ? (
        <Button type="button" variant="secondary" onClick={() => setRejecting(true)}>
          Reject…
        </Button>
      ) : (
        <form onSubmit={rejectForm.onSubmit} className="flex flex-col gap-3 border-t border-slate-200 pt-4">
          <input type="hidden" name="applicationId" value={applicationId} />
          <Field label="Reason for rejection" htmlFor="reason" error={rejectForm.errors.reason} required>
            <textarea id="reason" name="reason" rows={3} className={inputClass} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" variant="danger" disabled={rejectForm.pending}>
              {rejectForm.pending ? "Rejecting…" : "Reject application"}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
