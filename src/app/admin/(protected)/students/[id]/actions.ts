"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ZodType } from "zod";
import type { FormState } from "@/components/useFormAction";
import { requireAdmin } from "@/server/auth";
import { ServiceError } from "@/server/errors";
import { formContacts, formFields } from "@/server/form-data";
import { recordItem, recordPayment, updateItem, updatePayment, voidItem, voidPayment } from "@/server/ledger";
import { updateStudent } from "@/server/students";
import { fieldErrors, itemSchema, paymentSchema, studentUpdateSchema, voidSchema } from "@/server/validation";

/** Validate → run → revalidate the student page. ServiceErrors become a form message. */
async function run<T>(
  fd: FormData,
  schema: ZodType<T>,
  fn: (data: T, ctx: { adminId: string; studentId: string; entryId: string }) => Promise<unknown>,
): Promise<FormState> {
  const admin = await requireAdmin();
  const fields = formFields(fd);
  const parsed = schema.safeParse(fields);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  try {
    await fn(parsed.data, { adminId: admin.id, studentId: fields.studentId ?? "", entryId: fields.entryId ?? "" });
  } catch (e) {
    if (e instanceof ServiceError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/admin/students/${fields.studentId}`);
  revalidatePath("/admin/students");
  return { ok: true };
}

export async function addPayment(_p: FormState, fd: FormData) {
  return run(fd, paymentSchema, (d, c) => recordPayment(c.studentId, d, c.adminId));
}

export async function editPayment(_p: FormState, fd: FormData) {
  return run(fd, paymentSchema, (d, c) => updatePayment(c.studentId, c.entryId, d));
}

export async function cancelPayment(_p: FormState, fd: FormData) {
  return run(fd, voidSchema, (d, c) => voidPayment(c.studentId, c.entryId, d.reason));
}

export async function addItem(_p: FormState, fd: FormData) {
  return run(fd, itemSchema, (d, c) => recordItem(c.studentId, d, c.adminId));
}

export async function editItem(_p: FormState, fd: FormData) {
  return run(fd, itemSchema, (d, c) => updateItem(c.studentId, c.entryId, d));
}

export async function cancelItem(_p: FormState, fd: FormData) {
  return run(fd, voidSchema, (d, c) => voidItem(c.studentId, c.entryId, d.reason));
}

export async function saveStudent(_p: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const fields = formFields(fd);
  const parsed = studentUpdateSchema.safeParse({ ...fields, contacts: formContacts(fd) });
  if (!parsed.success) return { errors: fieldErrors(parsed.error), message: "Please fix the highlighted fields." };
  try {
    await updateStudent(fields.studentId, parsed.data);
  } catch (e) {
    if (e instanceof ServiceError) return { message: e.message };
    throw e;
  }
  revalidatePath(`/admin/students/${fields.studentId}`);
  revalidatePath("/admin/students");
  redirect(`/admin/students/${fields.studentId}`);
}
