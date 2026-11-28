"use server";

import { redirect } from "next/navigation";
import { createApplication } from "@/server/applications";
import { ServiceError } from "@/server/errors";
import { formContacts, formFields } from "@/server/form-data";
import { deleteUpload, saveUpload } from "@/server/uploads";
import { applicationSchema, fieldErrors } from "@/server/validation";

export type ApplyState = { errors?: Record<string, string>; message?: string };

export async function submitApplication(_prev: ApplyState, formData: FormData): Promise<ApplyState> {
  const fields = formFields(formData);
  if (fields.noMedical === "on") {
    for (const k of ["allergies", "conditions", "medications", "doctorName", "doctorPhone"]) delete fields[k];
  }
  const parsed = applicationSchema.safeParse({ ...fields, contacts: formContacts(formData) });

  const file = formData.get("birthCertificate");
  const fileError = file instanceof File && file.size > 0 ? null : "Please upload the birth certificate";

  const confirmError = fields.confirm === "on" ? null : "Please confirm the information is correct";

  if (!parsed.success || fileError || confirmError) {
    const errors = parsed.success ? {} : fieldErrors(parsed.error);
    if (fileError) errors.birthCertificate = fileError;
    if (confirmError) errors.confirm = confirmError;
    return { errors, message: "Please fix the highlighted fields." };
  }

  const upload = await saveUpload(file as File);
  if (!upload.ok) return { errors: { birthCertificate: upload.error }, message: "Please fix the highlighted fields." };

  let reference: string;
  try {
    ({ reference } = await createApplication(parsed.data, upload.id));
  } catch (e) {
    await deleteUpload(upload.id);
    if (e instanceof ServiceError) return { message: e.message };
    console.error(e);
    return { message: "Something went wrong saving your application. Please try again." };
  }
  redirect(`/apply/submitted?ref=${encodeURIComponent(reference)}`);
}
