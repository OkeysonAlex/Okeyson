import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

type FileKind = "pdf" | "jpg" | "png";

const CONTENT_TYPES: Record<FileKind, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
};

const ID_PATTERN = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;

function uploadDir() {
  return resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "storage/uploads");
}

const startsWith = (bytes: Uint8Array, sig: number[]) => sig.every((b, i) => bytes[i] === b);

/** Identifies a file by its first bytes, not its name. */
export function detectFileType(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46])) return "pdf";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "png";
  return null;
}

export async function saveUpload(
  file: File | null | undefined,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!file || file.size === 0) return { ok: false, error: "Please upload the birth certificate" };
  if (file.size > MAX_UPLOAD_BYTES) return { ok: false, error: "File must be 5 MB or smaller" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = detectFileType(bytes);
  if (!kind) return { ok: false, error: "File must be a PDF, JPG or PNG" };

  const id = `${randomUUID()}.${kind}`;
  await mkdir(uploadDir(), { recursive: true });
  await writeFile(join(uploadDir(), id), bytes);
  return { ok: true, id };
}

export async function readUpload(id: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!ID_PATTERN.test(id)) return null;
  try {
    const bytes = await readFile(join(uploadDir(), id));
    const kind = id.split(".").pop() as FileKind;
    return { bytes, contentType: CONTENT_TYPES[kind] };
  } catch {
    return null;
  }
}

export async function deleteUpload(id: string): Promise<void> {
  if (!ID_PATTERN.test(id)) return;
  await unlink(join(uploadDir(), id)).catch(() => {});
}
