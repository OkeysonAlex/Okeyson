"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/useFormAction";
import { approveApplication, rejectApplication } from "@/server/applications";
import { requireAdmin } from "@/server/auth";
import { ServiceError } from "@/server/errors";
import { rejectSchema } from "@/server/validation";

export async function approve(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("applicationId") ?? "");
  const classId = String(fd.get("classId") ?? "");
  let studentId: string;
  try {
    ({ studentId } = await approveApplication(id, classId, admin.id));
  } catch (e) {
    if (e instanceof ServiceError) return { message: e.message };
    throw e;
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/students/${studentId}`);
}

export async function reject(_prev: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = String(fd.get("applicationId") ?? "");
  const parsed = rejectSchema.safeParse({ reason: fd.get("reason") });
  if (!parsed.success) return { errors: { reason: parsed.error.issues[0].message } };
  try {
    await rejectApplication(id, parsed.data.reason, admin.id);
  } catch (e) {
    if (e instanceof ServiceError) return { message: e.message };
    throw e;
  }
  revalidatePath("/admin", "layout");
  return { ok: true };
}
