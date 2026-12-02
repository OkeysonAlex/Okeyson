import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { del, get, put } from "@vercel/blob";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

type FileKind = "pdf" | "jpg" | "png";

const CONTENT_TYPES: Record<FileKind, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
};

const ID_PATTERN = /^[0-9a-f-]{36}\.(pdf|jpg|png)$/;

/** Where uploaded files live: Vercel Blob when a token is configured (on Vercel), else the local disk. */
type Store = {
  write(id: string, bytes: Uint8Array, contentType: string): Promise<void>;
  read(id: string): Promise<Buffer | null>;
  remove(id: string): Promise<void>;
};

function uploadDir() {
  return resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR ?? "storage/uploads");
}

const diskStore: Store = {
  async write(id, bytes) {
    await mkdir(uploadDir(), { recursive: true });
    await writeFile(join(uploadDir(), id), bytes);
  },
  async read(id) {
    return readFile(join(uploadDir(), id)).catch(() => null);
  },
  async remove(id) {
    await unlink(join(uploadDir(), id)).catch(() => {});
  },
};

const blobPath = (id: string) => `birth-certificates/${id}`;

const blobStore: Store = {
  async write(id, bytes, contentType) {
    await put(blobPath(id), Buffer.from(bytes), { access: "private", contentType, addRandomSuffix: false });
  },
  async read(id) {
    const result = await get(blobPath(id), { access: "private" });
    if (!result) return null;
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  },
  async remove(id) {
    await del(blobPath(id)).catch(() => {});
  },
};

const store = (): Store => (process.env.BLOB_READ_WRITE_TOKEN ? blobStore : diskStore);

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
  await store().write(id, bytes, CONTENT_TYPES[kind]);
  return { ok: true, id };
}

export async function readUpload(id: string): Promise<{ bytes: Buffer; contentType: string } | null> {
  if (!ID_PATTERN.test(id)) return null;
  const bytes = await store().read(id);
  if (!bytes) return null;
  const kind = id.split(".").pop() as FileKind;
  return { bytes, contentType: CONTENT_TYPES[kind] };
}

export async function deleteUpload(id: string): Promise<void> {
  if (!ID_PATTERN.test(id)) return;
  await store().remove(id);
}
