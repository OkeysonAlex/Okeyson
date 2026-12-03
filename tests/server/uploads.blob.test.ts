import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

// In-memory stand-in for the Vercel Blob service.
const store = new Map<string, { bytes: Uint8Array<ArrayBuffer>; access: string; contentType?: string }>();
vi.mock("@vercel/blob", () => ({
  put: vi.fn(async (pathname: string, body: Uint8Array, opts: { access: string; contentType?: string }) => {
    store.set(pathname, { bytes: new Uint8Array(body), access: opts.access, contentType: opts.contentType });
    return { pathname, url: `https://blob.test/${pathname}` };
  }),
  get: vi.fn(async (pathname: string) => {
    const b = store.get(pathname);
    if (!b) return null;
    return { stream: new Blob([b.bytes]).stream(), blob: { pathname, contentType: b.contentType } };
  }),
  del: vi.fn(async (pathname: string) => {
    store.delete(pathname);
  }),
}));

import { put } from "@vercel/blob";
import { deleteUpload, readUpload, saveUpload } from "@/server/uploads";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);

let dir: string;
beforeEach(() => {
  store.clear();
  vi.mocked(put).mockClear();
  dir = mkdtempSync(join(tmpdir(), "uploads-blob-"));
  process.env.UPLOAD_DIR = dir;
  process.env.BLOB_READ_WRITE_TOKEN = "vercel_blob_rw_test";
});
afterEach(() => {
  delete process.env.BLOB_READ_WRITE_TOKEN;
});

test("with a Blob token, files go to private Blob storage, not the disk", async () => {
  const r = await saveUpload(new File([PDF], "cert.pdf"));
  if (!r.ok) throw new Error(r.error);
  expect(r.id).toMatch(/^[0-9a-f-]{36}\.pdf$/);
  expect(store.get(`birth-certificates/${r.id}`)).toMatchObject({ access: "private", contentType: "application/pdf" });
  expect(readdirSync(dir)).toEqual([]);

  const read = await readUpload(r.id);
  expect(read?.contentType).toBe("application/pdf");
  expect(read?.bytes.equals(Buffer.from(PDF))).toBe(true);

  await deleteUpload(r.id);
  expect(store.size).toBe(0);
  expect(await readUpload(r.id)).toBeNull();
});

test("with a Blob token, a disguised file is still rejected and nothing is stored", async () => {
  const r = await saveUpload(new File([EXE], "cert.pdf"));
  expect(r).toEqual({ ok: false, error: "File must be a PDF, JPG or PNG" });
  expect(put).not.toHaveBeenCalled();
});

test("with a Blob token, path traversal ids are still refused", async () => {
  expect(await readUpload("../../.env")).toBeNull();
});
