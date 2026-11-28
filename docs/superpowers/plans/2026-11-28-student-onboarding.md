# Student Onboarding App Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Next.js app where families apply for admission, admins approve them into enrolled students, and admins record fee payments and items given over time.

**Architecture:** Next.js App Router with server components and server actions. Pages and actions are thin. All business logic lives in plain TypeScript service modules under `src/server/`, which take validated input and use Prisma. Those modules are what the Vitest tests exercise, against a separate SQLite test database. Uploads live on disk under `storage/uploads/` and are served only by an authenticated route handler.

**Tech Stack:** Next.js 16 (App Router, TypeScript, Tailwind CSS 4), Prisma 7.10.1 (stable, **not** the 8.x RC tagged `latest`) with `@prisma/adapter-better-sqlite3`, Zod 4, iron-session 8, bcryptjs, Vitest, Playwright. Node 26 is installed.

**Spec:** `docs/superpowers/specs/2026-11-28-student-onboarding-design.md`

## Global Constraints

- Runs with `npm install && npm run dev`, with no external services. The database is `prisma/dev.db`.
- Uploads are stored under `storage/uploads/` (gitignored) and **never** under `public/`. File names are randomized (`crypto.randomUUID()` + extension).
- Birth certificate: required; PDF, JPG or PNG only, verified by magic bytes; max 5 MB (5 * 1024 * 1024 bytes).
- Money is stored as integers in the smallest currency unit (e.g. 1500.50 → 150050). It's displayed with the `currency` setting.
- Fee status for the current term is computed and never stored. It's Unpaid when the sum is 0, Paid when the sum ≥ `feePerTerm`, and Part-paid otherwise. Voided entries are excluded.
- Payments and items are never deleted. They can be edited, or voided with a required reason.
- Every admin page, server action and file route calls `requireAdmin()` on the server. Middleware alone is not enough.
- Every form is validated with Zod on the server.
- Age is computed from date of birth and never input.
- References: applications `APP-<YYYY>-<NNNN>`, students `STU-<YYYY>-<NNNN>` (4-digit zero-padded running number per year, may grow past 9999).
- First admin is seeded from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Git user identity is not configured on this machine. Ask the user before the first commit.

## Review Focus

1. **A disguised or oversized upload** (an `.exe` renamed to `.pdf`, a 6 MB scan) should be rejected with a clear field error, and no file should be left in `storage/uploads/`. Tests are in Task 4 (signature check) and Task 6 (no orphan file when the DB write fails or validation fails).
2. **Two admins approving the same application at once** should produce exactly one Student, and the second admin should get "Application already reviewed". Test is in Task 8.
3. **A date of birth in the future, or one giving an age under 1 or over 25**, should be rejected at submit. Test is in Task 4.
4. **Payments from another term, overpayments and voided payments** should be handled correctly. Other-term payments don't count toward current status, overpayment shows Paid (not an error), and voided payments don't count. Tests are in Tasks 3 and 9.
5. **An admin who is deactivated while logged in** should be locked out on their next request, not when the cookie expires. Test is in Task 7.

---

## File Structure

```
prisma/schema.prisma            data model
prisma.config.ts                Prisma 7 config (schema path, datasource url, seed)
prisma/seed.ts                  first admin + default settings
src/server/db.ts                Prisma client singleton (adapter)
src/server/domain.ts            pure functions: age, money, fee status, reference formatting
src/server/validation.ts        Zod schemas for every form
src/server/uploads.ts           save/read/delete uploaded files, signature sniffing
src/server/settings.ts          settings, classes, item types
src/server/applications.ts      create, list, get, approve, reject
src/server/students.ts          list/search, get, update
src/server/ledger.ts            fee payments + items issued, void, fee status
src/server/auth.ts              hashing, login, session, requireAdmin, admin users
src/app/page.tsx                landing
src/app/apply/...               public form + submitted page
src/app/admin/...               admin pages + server actions (actions.ts per route segment)
src/app/api/files/[id]/route.ts authenticated file download
src/components/...              shared UI (Field, Button, StatusBadge, Table)
tests/setup/global-setup.ts     reset test DB once
tests/setup/db.ts               resetDb() truncation helper
tests/server/*.test.ts          service tests
e2e/onboarding.spec.ts          Playwright happy path
```

---

### Task 1: Scaffold the project and test harness

**Files:**
- Create: everything `create-next-app` makes, plus `vitest.config.ts`, `.env.example`, `.env`, `tests/smoke.test.ts`
- Modify: `.gitignore` (add `storage/`, `prisma/*.db*`, `src/generated/`, `.env`), `README.md`

**Interfaces:**
- Produces: `npm test` (Vitest run), `npm run dev`, path alias `@/*` → `src/*`

- [ ] **Step 1:** In the repo root (it contains `README.md` and `docs/`), run `npx create-next-app@16 . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm --yes`. If it refuses because the directory isn't empty, scaffold into a temp folder and move the files in.
- [ ] **Step 2:** `npm i zod@4 iron-session@8 bcryptjs @prisma/client@7.10.1 @prisma/adapter-better-sqlite3@7.10.1` and `npm i -D prisma@7.10.1 vitest @vitejs/plugin-react vite-tsconfig-paths tsx @playwright/test`. If `better-sqlite3` fails to build natively on Node 26/Windows, switch to `@prisma/adapter-libsql` + `@libsql/client` and note it in the README.
- [ ] **Step 3:** Write `vitest.config.ts` with `tsconfigPaths()`, `environment: "node"`, `globalSetup: "tests/setup/global-setup.ts"`, `fileParallelism: false`, `env: { DATABASE_URL: "file:./prisma/test.db" }`. Add the scripts `"test": "vitest run"` and `"test:e2e": "playwright test"`.
- [ ] **Step 4:** Write `tests/smoke.test.ts` with `expect(1 + 1).toBe(2)`, and create an empty `tests/setup/global-setup.ts` exporting `async function setup() {}`. Run `npm test` and expect 1 passed.
- [ ] **Step 5:** Write `.env.example` / `.env` with `DATABASE_URL="file:./prisma/dev.db"`, `SESSION_SECRET` (≥32 chars), `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Update the README with setup steps.
- [ ] **Step 6:** Run `npm run build` and expect success. Commit with "chore: scaffold Next.js app with Vitest".

---

### Task 2: Data model, DB client, seed, test DB reset

**Files:**
- Create: `prisma/schema.prisma`, `prisma.config.ts`, `prisma/seed.ts`, `src/server/db.ts`, `tests/setup/db.ts`, `tests/server/db.test.ts`
- Modify: `tests/setup/global-setup.ts`, `package.json` (scripts `db:push`, `db:seed`, `postinstall: prisma generate`)

**Interfaces:**
- Produces: `prisma` (PrismaClient singleton from `@/server/db`), generated client at `src/generated/prisma`, `resetDb(): Promise<void>` from `tests/setup/db.ts`, and all models below.

Schema (generator `prisma-client`, output `../src/generated/prisma`, datasource `sqlite`):
- `Admin { id String @id @default(cuid()), name, email @unique, passwordHash, active Boolean @default(true), createdAt }`
- `SchoolClass { id, name @unique, feePerTerm Int, active Boolean @default(true) }`
- `ItemType { id, name @unique, active Boolean @default(true) }`
- `Setting { key String @id, value String }`
- `Application { id, reference @unique, status String @default("PENDING") /* PENDING|APPROVED|REJECTED */, firstName, lastName, otherNames String?, dateOfBirth DateTime, gender String, requestedClassId → SchoolClass, birthCertificateId String /* upload file id */, allergies String?, conditions String?, medications String?, doctorName String?, doctorPhone String?, rejectionReason String?, reviewedById String? → Admin, reviewedAt DateTime?, createdAt, contacts EmergencyContact[], student Student? }`
- `EmergencyContact { id, name, relationship, phone, email String?, applicationId String? → Application (cascade), studentId String? → Student (cascade) }`
- `Student { id, admissionNumber @unique, firstName, lastName, otherNames?, dateOfBirth, gender, classId → SchoolClass, birthCertificateId, allergies?, conditions?, medications?, doctorName?, doctorPhone?, applicationId String @unique → Application, enrolledAt @default(now()), contacts, payments FeePayment[], items ItemIssued[] }`
- `FeePayment { id, studentId → Student, term, amount Int, datePaid DateTime, receiptNumber, note?, recordedById → Admin, voidedAt DateTime?, voidReason String?, createdAt }`
- `ItemIssued { id, studentId → Student, itemTypeId → ItemType, quantity Int, dateGiven DateTime, note?, recordedById → Admin, voidedAt?, voidReason?, createdAt }`

- [ ] **Step 1: Write the failing test** `tests/server/db.test.ts`. It calls `resetDb()`, creates a `SchoolClass` named "JSS1" with `feePerTerm: 5000000`, and reads it back. It also checks that a second `create` with the same name throws (unique constraint).
- [ ] **Step 2:** Run `npm test` and expect FAIL (no prisma client).
- [ ] **Step 3:** Write the schema and `prisma.config.ts` (`schema: "prisma/schema.prisma"`, `datasource.url: env("DATABASE_URL")`, `migrations.seed: "tsx prisma/seed.ts"`). `src/server/db.ts` builds `new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: process.env.DATABASE_URL! }) })`, cached on `globalThis` in dev. Global setup runs `npx prisma db push --force-reset` with `DATABASE_URL=file:./prisma/test.db` via `execSync`. `resetDb()` deletes from every table in child-to-parent order.
- [ ] **Step 4:** The seed upserts the admin from env (bcrypt hash, cost 10) and the settings `currentTerm` = "2026/2027 First Term" and `currency` = "₦" (editable in Settings). It's idempotent, so running it twice doesn't fail. Add `npm run db:setup` = `prisma db push && prisma db seed`.
- [ ] **Step 5:** Run `npm test` and expect PASS, then `npm run db:setup` and expect it to succeed twice in a row. Commit with "feat: add data model and seed".

---

### Task 3: Pure domain functions

**Files:**
- Create: `src/server/domain.ts`, `tests/server/domain.test.ts`

**Interfaces:**
- Produces:
  - `ageOn(dob: Date, on?: Date): number`
  - `parseMoney(input: string): number | null`, where "1,500.50" → 150050, "1500" → 150000, "abc"/"-5"/"1.234" → null
  - `formatMoney(minor: number, currency: string): string`, where (150050, "₦") → "₦1,500.50"
  - `type FeeStatus = "PAID" | "PART_PAID" | "UNPAID"`
  - `feeStatus(payments: {amount: number; term: string; voidedAt: Date | null}[], term: string, feePerTerm: number): { status: FeeStatus; paid: number; balance: number }`, where balance is never negative
  - `formatReference(prefix: "APP" | "STU", year: number, seq: number): string`

- [ ] **Step 1: Write the failing tests:**
  - `ageOn(new Date("2015-06-15"), new Date("2026-06-14"))` → 10, and on `"2026-06-15"` → 11
  - `parseMoney` with the cases above
  - `formatMoney(150050, "₦") === "₦1,500.50"`
  - `feeStatus([], "T1", 5000)` → UNPAID, paid 0, balance 5000
  - `[{amount:2000,term:"T1",voidedAt:null}]` → PART_PAID, balance 3000
  - `[{5000,"T1"}, {9999,"T2"}]` for T1 → PAID, so other-term payments are ignored
  - `[{7000,"T1"}]` → PAID, balance 0
  - `[{5000,"T1",voidedAt:new Date()}]` → UNPAID
  - `formatReference("APP", 2026, 42) === "APP-2026-0042"` and `formatReference("STU", 2026, 12345) === "STU-2026-12345"`
- [ ] **Step 2:** Run `npx vitest run tests/server/domain.test.ts` and expect FAIL.
- [ ] **Step 3:** Implement (pure, no imports from db).
- [ ] **Step 4:** Run the tests and expect PASS. Commit with "feat: add domain helpers".

---

### Task 4: Validation and upload storage

**Files:**
- Create: `src/server/validation.ts`, `src/server/uploads.ts`, `tests/server/validation.test.ts`, `tests/server/uploads.test.ts`

**Interfaces:**
- Produces:
  - `applicationSchema` (Zod) → `ApplicationInput { firstName, lastName, otherNames?, dateOfBirth: Date, gender: "MALE"|"FEMALE", requestedClassId, contacts: {name, relationship, phone, email?}[] (min 1, max 5), allergies?, conditions?, medications?, doctorName?, doctorPhone? }`
  - Phone: `/^\+?[0-9 ()-]{7,20}$/`. Names are trimmed, 1–80 chars. Empty optional strings → undefined.
  - DOB: the refine fails with "Date of birth can't be in the future" or "Age must be between 1 and 25", using `ageOn`.
  - `paymentSchema { term, amount (string → parseMoney, must be > 0), datePaid, receiptNumber (1–50), note? }`, `itemSchema { itemTypeId, quantity int 1–100, dateGiven, note? }`, `voidSchema { reason 3–200 }`, `classSchema { name, feePerTerm (string → parseMoney) }`, `loginSchema`, `adminSchema { name, email, password min 8 }`, `rejectSchema { reason 3–500 }`
  - `MAX_UPLOAD_BYTES = 5 * 1024 * 1024`
  - `detectFileType(bytes: Uint8Array): "pdf" | "jpg" | "png" | null`, using magic bytes: `%PDF` = 25 50 44 46, JPEG = FF D8 FF, PNG = 89 50 4E 47
  - `saveUpload(file: File): Promise<{ ok: true; id: string } | { ok: false; error: string }>`. `id` is `<uuid>.<ext>`.
  - `readUpload(id: string): Promise<{ bytes: Buffer; contentType: string } | null>`. It rejects any id not matching `/^[0-9a-f-]{36}\.(pdf|jpg|png)$/`, which prevents path traversal.
  - `deleteUpload(id: string): Promise<void>`
  - The upload dir comes from `process.env.UPLOAD_DIR ?? "storage/uploads"`, and tests set a temp dir.

- [ ] **Step 1: Write the failing tests:**
  - A valid input parses.
  - Zero contacts fails.
  - DOB tomorrow fails with the "future" message.
  - DOB 30 years ago fails with the age message.
  - Phone "abc" fails.
  - `saveUpload` with a real PDF header succeeds and the file exists on disk.
  - `saveUpload` with MZ bytes named `x.pdf` → `{ok:false, error:"File must be a PDF, JPG or PNG"}` and nothing is written.
  - A 6 MB buffer → `{ok:false, error:"File must be 5 MB or smaller"}`.
  - `readUpload("../../.env")` → null.
  - Round-trip read returns `contentType: "application/pdf"`.
- [ ] **Step 2:** Run the tests and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run the tests and expect PASS. Commit with "feat: add validation and upload storage".

---

### Task 5: Settings, classes, item types (services)

**Files:**
- Create: `src/server/settings.ts`, `tests/server/settings.test.ts`

**Interfaces:**
- Produces:
  - `getSettings(): Promise<{ currentTerm: string; currency: string }>`, with defaults when rows are missing
  - `updateSettings(input: { currentTerm: string; currency: string }): Promise<void>`
  - `listClasses(opts?: { includeInactive?: boolean })`, `createClass({name, feePerTerm})`, `updateClass(id, {name, feePerTerm, active})`
  - `listItemTypes(opts?)`, `createItemType({name})`, `updateItemType(id, {name, active})`
  - Duplicate names throw `new ServiceError("A class with that name already exists")`. `ServiceError extends Error` is exported from `src/server/errors.ts`, and actions show its message to the user.

- [ ] **Step 1: Write the failing tests:** defaults are returned on an empty DB; update then get round-trips; a duplicate class name throws ServiceError; an inactive class is hidden from `listClasses()` but shown with `includeInactive`.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement. Map Prisma `P2002` to ServiceError.
- [ ] **Step 4:** Run and expect PASS. Commit with "feat: add settings services".

---

### Task 6: Public application flow

**Files:**
- Create: `src/server/applications.ts` (create part), `src/app/page.tsx` (replace), `src/app/apply/page.tsx`, `src/app/apply/ApplicationForm.tsx` (client), `src/app/apply/actions.ts`, `src/app/apply/submitted/page.tsx`, `src/components/Field.tsx`, `src/components/Button.tsx`, `tests/server/applications.create.test.ts`

**Interfaces:**
- Consumes: `applicationSchema`, `saveUpload`, `deleteUpload`, `formatReference`, `listClasses`
- Produces:
  - `createApplication(input: ApplicationInput, birthCertificateId: string): Promise<{ reference: string }>`. It generates the reference in a transaction as the count of this year's applications + 1, retrying up to 3 times on P2002. It throws ServiceError if `requestedClassId` is unknown or inactive.
  - Server action `submitApplication(prev, formData): Promise<{ errors?: Record<string,string>; message?: string }>`. It parses the form (contacts sent as `contacts.0.name` etc.), validates, saves the upload, and calls `createApplication`. **If `createApplication` throws, it calls `deleteUpload`.** On success it `redirect`s to `/apply/submitted?ref=…`.

- [ ] **Step 1: Write the failing tests:**
  - Creating twice gives `APP-<thisYear>-0001` then `-0002`, and the contacts are stored.
  - An unknown class throws ServiceError and creates no application row.
  - Action-level test (call `submitApplication` directly with a `FormData`, mocking `next/navigation` redirect via `vi.mock`): with an invalid DOB it returns field errors **and** the upload dir stays empty. With an inactive class, the saved upload is deleted.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement the service and action.
- [ ] **Step 4:** Build the UI, a single page with sections Student / Emergency contacts (add/remove rows, 1–5) / Medical (with a "No known medical issues" checkbox that clears and hides the fields) / Birth certificate / Review checkbox + Submit. Use `useActionState`, show per-field errors, and keep entered values on error. The landing page has the school name from `NEXT_PUBLIC_SCHOOL_NAME` (default "Our School") and an "Apply now" button. The submitted page shows the reference prominently with "Keep this reference number".
- [ ] **Step 5:** Run and expect PASS. With `npm run dev`, submit a real application in the browser and check the row exists (`npx prisma studio`). Commit with "feat: public application form".

---

### Task 7: Admin authentication

**Files:**
- Create: `src/server/auth.ts`, `src/app/admin/login/page.tsx`, `src/app/admin/login/actions.ts`, `src/app/admin/layout.tsx` (nav + logout; login page excluded via a `(protected)` route group: `src/app/admin/(protected)/layout.tsx`), `src/middleware.ts`, `tests/server/auth.test.ts`

**Interfaces:**
- Produces:
  - `hashPassword(pw): Promise<string>`, `verifyPassword(pw, hash): Promise<boolean>` (bcryptjs, cost 10)
  - `authenticate(email, password): Promise<{ id: string; name: string } | null>`, which returns null for an unknown email, a wrong password or an **inactive** admin
  - `getSession()`, which is iron-session over `cookies()` with cookie name `so_session`, `httpOnly`, `sameSite: "lax"`, `secure` in production, 8h maxAge, and data `{ adminId?: string }`
  - `requireAdmin(): Promise<{ id: string; name: string; email: string }>`. It loads the admin from the DB **on every call** and redirects to `/admin/login` if there's no session or the admin is missing or inactive.
  - `listAdmins()`, `createAdmin({name,email,password})`, `setAdminActive(id, active, actingAdminId)` (throws ServiceError "You can't deactivate yourself"), `resetAdminPassword(id, password)`
  - Middleware: redirects `/admin/*` (except `/admin/login`) to login when the cookie is absent. This is a UX convenience only.

- [ ] **Step 1: Write the failing tests:**
  - `authenticate` succeeds with the correct password and fails with a wrong one.
  - It fails after `setAdminActive(id,false)`.
  - A user-lookup helper `loadActiveAdmin(id)` (used by `requireAdmin`) returns null after deactivation. This is the testable seam for Review Focus #5.
  - Self-deactivation throws.
  - A duplicate email throws ServiceError.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement. On login, use the generic error message "Email or password is incorrect".
- [ ] **Step 4:** Run and expect PASS. Manually log in with the seeded admin, log out, and visit `/admin` while logged out, which should redirect. Commit with "feat: admin authentication".

---

### Task 8: Application review (approve / reject) and file access

**Files:**
- Modify: `src/server/applications.ts`
- Create: `src/app/admin/(protected)/applications/page.tsx`, `.../applications/[id]/page.tsx`, `.../applications/[id]/actions.ts`, `src/app/api/files/[id]/route.ts`, `src/components/StatusBadge.tsx`, `tests/server/applications.review.test.ts`

**Interfaces:**
- Consumes: `requireAdmin`, `readUpload`, `formatReference`, `ageOn`
- Produces:
  - `listApplications(status?: "PENDING"|"APPROVED"|"REJECTED")`, newest first, with the requested class name
  - `getApplication(id)`, with contacts, requested class, reviewer name and linked student id
  - `approveApplication(id, classId, adminId): Promise<{ studentId: string; admissionNumber: string }>`. In one `$transaction`, it does `updateMany({ where: { id, status: "PENDING" }, data: { status: "APPROVED", reviewedById, reviewedAt } })`, and if `count === 0` it throws ServiceError "Application already reviewed". It then creates the Student, copying the fields and contacts, with admission number `STU-<year>-<seq>`.
  - `rejectApplication(id, reason, adminId)`, using the same PENDING guard
  - `GET /api/files/[id]`: calls `requireAdmin` (returns 401 JSON instead of redirecting when there's no session), then `readUpload`. It returns 404 if the file is missing, and otherwise the bytes with `Content-Type` and `Content-Disposition: inline`, plus `Cache-Control: private, no-store`.

- [ ] **Step 1: Write the failing tests:**
  - Approve creates a student with the copied contacts and assigned class (which differs from the requested one) and `STU-<year>-0001`.
  - Approving again throws "Application already reviewed".
  - `Promise.allSettled([approve(a), approve(a)])` gives exactly 1 fulfilled and `student.count() === 1`.
  - Reject stores the reason. Rejecting an approved application throws.
  - Editing the student later doesn't change the application's fields.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement the services and route.
- [ ] **Step 4:** Build the UI. The list has status tabs (Pending default) and a table of reference, name, age, requested class and submitted date. The detail page shows all fields, contacts, medical info and a "View birth certificate" link to `/api/files/<id>`. The Approve form has a class select defaulting to the requested class; the Reject form has a required reason. After approving, it redirects to the student page.
- [ ] **Step 5:** Run and expect PASS. Manually check `/api/files/<id>` in a private window, which should give 401. Commit with "feat: application review".

---

### Task 9: Students, fee payments, items given

**Files:**
- Create: `src/server/students.ts`, `src/server/ledger.ts`, `src/app/admin/(protected)/students/page.tsx`, `.../students/[id]/page.tsx`, `.../students/[id]/actions.ts`, `.../students/[id]/edit/page.tsx`, `tests/server/students.test.ts`, `tests/server/ledger.test.ts`

**Interfaces:**
- Consumes: `feeStatus`, `getSettings`, `formatMoney`, validation schemas, `requireAdmin`
- Produces:
  - `listStudents({ q?, classId? })`. `q` matches name or admission number (case-insensitive) and the results are ordered by last name. Each row includes `feeStatus` for the current term.
  - `getStudent(id)`, with class, contacts, payments (newest first, including voided) and items (with type name)
  - `updateStudent(id, input)`. It covers names, DOB, gender, classId, medical fields and contacts (replace-all), validated by an `studentUpdateSchema` added to `validation.ts` (the same rules as the application minus upload and requested class).
  - `recordPayment(studentId, PaymentInput, adminId)`, `updatePayment(paymentId, PaymentInput)` (throws if voided), `voidPayment(paymentId, reason)` (throws if already voided)
  - `recordItem(studentId, ItemInput, adminId)` (throws if the item type is inactive), `updateItem`, `voidItem`
  - `studentFeeStatus(studentId): Promise<{ status, paid, balance, feePerTerm, term }>`

- [ ] **Step 1: Write the failing tests:**
  - Search "ada" finds "Ada Obi". Search by admission number works. Filtering by class works.
  - With fee 5000: record 2000 → PART_PAID. Record 3000 → PAID. Void the 3000 → PART_PAID again, and the voided row still exists. Voiding twice throws.
  - A payment with term "Old Term" doesn't affect the current status.
  - Updating a voided payment throws.
  - `recordItem` with an inactive item type throws.
  - `updateStudent` replacing contacts leaves exactly the new set.
- [ ] **Step 2:** Run and expect FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Build the UI. The list has a search box, class filter, and a table of admission number, name, class, age and fee status badge. The detail page has a header card (name, admission number, class, age, fee status with paid/balance), tabs or sections for Details, Emergency contacts, Medical, **Payments** (an add form defaulting the term to the current term and the date to today, plus a ledger table where voided rows are struck through and show the reason, with Edit and Void per row), and **Items given** (an add form plus a log table with Edit and Void). Voiding asks for the reason in a small inline form.
- [ ] **Step 5:** Run and expect PASS. Commit with "feat: students, payments and items".

---

### Task 10: Settings and admin users UI

**Files:**
- Create: `src/app/admin/(protected)/settings/page.tsx`, `.../settings/actions.ts`

**Interfaces:**
- Consumes: everything from Task 5, and `listAdmins` / `createAdmin` / `setAdminActive` / `resetAdminPassword` from Task 7

- [ ] **Step 1:** Build the page with sections:
  - General: current term, currency.
  - Classes: table with name, fee per term (formatted), active toggle and edit; plus an add form.
  - Item types: the same pattern.
  - Admins: list, add, activate/deactivate, reset password.
  - Every action calls `requireAdmin`, validates, catches ServiceError into a form message, and calls `revalidatePath`.
- [ ] **Step 2:** Do it manually: add a class with fee "15,000", see it in the apply form's class dropdown, deactivate it and see it disappear from the apply form. Deactivate a second admin who is logged in another browser, and their next click should land on login. Run `npm test` and expect all to pass. Commit with "feat: settings UI".

---

### Task 11: Dashboard and end-to-end test

**Files:**
- Create: `src/app/admin/(protected)/page.tsx`, `playwright.config.ts`, `e2e/onboarding.spec.ts`
- Modify: `README.md` (usage + test commands)

**Interfaces:**
- Produces: `getDashboardCounts(): Promise<{ pendingApplications; students; unpaidThisTerm }>` in `src/server/students.ts`

- [ ] **Step 1: Write the failing test** `getDashboardCounts` in `tests/server/students.test.ts`. With 1 pending application, 2 students and 1 student with no current-term payment, it gives `{1, 2, 1}`.
- [ ] **Step 2:** Implement it, then build the dashboard: three stat cards linking to the filtered lists, plus the 5 newest pending applications.
- [ ] **Step 3:** Set up `playwright.config.ts`. Its `webServer` runs `npm run db:setup && npm run dev` with `DATABASE_URL=file:./prisma/e2e.db` and `UPLOAD_DIR=storage/e2e-uploads`, and the seed creates a class "Primary 1" with fee 50000 and an item type "Uniform" when `SEED_DEMO=1`.
- [ ] **Step 4:** Write `e2e/onboarding.spec.ts`. It applies with a tiny fixture PDF (`e2e/fixtures/birth-cert.pdf`) and sees an `APP-` reference. It logs in as the seed admin, opens Pending, opens the application, and approves it, landing on the student page with `STU-`. It records a payment of "200" for the current term, and the status badge shows "Part-paid". It records an item "Uniform" and sees it in the log.
- [ ] **Step 5:** Run `npx playwright install chromium && npm run test:e2e` and expect 1 passed. Run `npm test` and `npm run build`, both green. Commit with "feat: dashboard and e2e test".
