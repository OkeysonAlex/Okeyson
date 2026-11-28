import { mkdtempSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, expect, test } from "vitest";
import { deleteUpload, readUpload, saveUpload } from "@/server/uploads";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);
const EXE = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]);

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "uploads-"));
  process.env.UPLOAD_DIR = dir;
});

test("saves a real PDF and reads it back", async () => {
  const r = await saveUpload(new File([PDF], "cert.pdf"));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(r.id).toMatch(/^[0-9a-f-]{36}\.pdf$/);
  expect(readdirSync(dir)).toEqual([r.id]);
  const read = await readUpload(r.id);
  expect(read?.contentType).toBe("application/pdf");
  expect(read?.bytes.equals(Buffer.from(PDF))).toBe(true);
});

test("rejects a disguised executable and writes nothing", async () => {
  const r = await saveUpload(new File([EXE], "cert.pdf"));
  expect(r).toEqual({ ok: false, error: "File must be a PDF, JPG or PNG" });
  expect(readdirSync(dir)).toEqual([]);
});

test("rejects files over 5 MB", async () => {
  const big = new Uint8Array(6 * 1024 * 1024);
  big.set(PDF);
  const r = await saveUpload(new File([big], "big.pdf"));
  expect(r).toEqual({ ok: false, error: "File must be 5 MB or smaller" });
  expect(readdirSync(dir)).toEqual([]);
});

test("rejects a missing file", async () => {
  const r = await saveUpload(new File([], "empty.pdf"));
  expect(r).toEqual({ ok: false, error: "Please upload the birth certificate" });
});

test("refuses path traversal ids", async () => {
  expect(await readUpload("../../.env")).toBeNull();
});

test("deleteUpload removes the file", async () => {
  const r = await saveUpload(new File([PDF], "cert.pdf"));
  if (!r.ok) throw new Error("save failed");
  await deleteUpload(r.id);
  expect(readdirSync(dir)).toEqual([]);
});
