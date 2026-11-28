"use server";

import { revalidatePath } from "next/cache";
import { z, type ZodType } from "zod";
import type { FormState } from "@/components/useFormAction";
import { createAdmin, requireAdmin, resetAdminPassword, setAdminActive } from "@/server/auth";
import { ServiceError } from "@/server/errors";
import { formFields } from "@/server/form-data";
import { createClass, createItemType, updateClass, updateItemType, updateSettings } from "@/server/settings";
import { adminSchema, classSchema, fieldErrors, itemTypeSchema, passwordSchema, settingsSchema } from "@/server/validation";

async function run<T>(
  fd: FormData,
  schema: ZodType<T>,
  fn: (data: T, ctx: { adminId: string; id: string; active: boolean }) => Promise<unknown>,
): Promise<FormState> {
  const admin = await requireAdmin();
  const fields = formFields(fd);
  const parsed = schema.safeParse(fields);
  if (!parsed.success) return { errors: fieldErrors(parsed.error) };
  try {
    await fn(parsed.data, { adminId: admin.id, id: fields.id ?? "", active: fields.active === "on" });
  } catch (e) {
    if (e instanceof ServiceError) return { message: e.message };
    throw e;
  }
  // Classes, terms and currency show up across the admin area and on /apply.
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

export async function saveGeneral(_p: FormState, fd: FormData) {
  return run(fd, settingsSchema, (d) => updateSettings(d));
}

export async function addClass(_p: FormState, fd: FormData) {
  return run(fd, classSchema, (d) => createClass(d));
}

export async function editClass(_p: FormState, fd: FormData) {
  return run(fd, classSchema, (d, c) => updateClass(c.id, { ...d, active: c.active }));
}

export async function addItemType(_p: FormState, fd: FormData) {
  return run(fd, itemTypeSchema, (d) => createItemType(d));
}

export async function editItemType(_p: FormState, fd: FormData) {
  return run(fd, itemTypeSchema, (d, c) => updateItemType(c.id, { ...d, active: c.active }));
}

export async function addAdmin(_p: FormState, fd: FormData) {
  return run(fd, adminSchema, (d) => createAdmin(d));
}

export async function setAdminStatus(_p: FormState, fd: FormData) {
  return run(fd, z.object({}), (_d, c) => setAdminActive(c.id, c.active, c.adminId));
}

export async function resetPassword(_p: FormState, fd: FormData) {
  return run(fd, passwordSchema, (d, c) => resetAdminPassword(c.id, d.password));
}
