# Student Onboarding App — Design

Date: 2026-11-28
Status: Draft, awaiting approval

## Intent

A school needs one place where families apply for admission and staff turn accepted applications into enrolled student records. After enrollment, staff keep tracking each student's school-fee payments and the items handed to them (uniform, books, etc.) over time.

## Users

- **Applicant** (a parent, guardian or student): fills in a public application form. Has no account and no login.
- **Admin** (school staff): logs in, reviews applications, approves or rejects them, manages enrolled students, and records payments and items given.

## Goals

1. A public application form that collects:
   - Student: first name, last name, other names (optional), date of birth (age is computed from it, never typed in), gender, class applied for
   - Birth certificate upload (required; PDF, JPG or PNG, max 5 MB)
   - Emergency contacts: one or more, each with name, relationship, phone (required) and email (optional)
   - Medical info: allergies, medical conditions, current medications, doctor name and phone. All optional, with a "none" option.
2. On submit, the applicant sees a confirmation with an application reference number.
3. Admins see an application list filtered by status (Pending / Approved / Rejected) and can open any application, including viewing the birth certificate.
4. **Approve:** the admin assigns the actual class (defaulting to the requested class). That creates an enrolled Student with an auto-generated admission number. The application is kept and links to the student.
5. **Reject:** the admin enters a reason. The application stays on record.
6. Student records: a searchable list (by name or admission number, filterable by class), plus a detail page where admins can edit details, contacts and medical info.
7. **Fee payments, recorded over time** as a ledger. Each entry has amount, date paid, term, receipt number and an optional note. The student page shows the history and the current term's status: **Paid / Part-paid / Unpaid**, computed from the class's fee for that term.
8. **Items given, recorded over time** as a log. Each entry has item type, quantity, date given and an optional note.
9. Admin settings:
   - Classes (name and fee per term)
   - Item types (e.g. Uniform, Textbooks, ID card)
   - Current term label (e.g. "2026/2027 First Term")
   - Currency code or symbol used for display
   - Admin users (add, deactivate, reset password)

## Non-goals (v1)

- Online payment. Fees are recorded only.
- Applicant accounts, and applicants checking their status online.
- Email or SMS notifications.
- Admins editing which questions the form asks (that's the form-builder idea, ruled out).
- Multiple schools or tenants.
- Roles beyond "admin". All admins can do everything.
- Attendance, grades, timetables or anything past onboarding plus fees and items.

## Anti-goals

- Birth certificates or medical info reachable without an admin login. Uploads must **never** be served from `public/`.
- Fee status that has to be updated by hand and drifts from the ledger. Status is always computed.
- Deleting history. Payments and item entries can be corrected (edited) or voided with a reason, but never silently removed.

## Constraints

- Runs locally with `npm install && npm run dev`, with no external accounts or services.
- Single school, single server.

## Approaches considered

| Approach | Trade-off |
|---|---|
| **A. Next.js + SQLite + Prisma, uploads saved to disk** | No setup, runs anywhere Node runs. To host on serverless (e.g. Vercel) later, the database moves to hosted Postgres (mostly a Prisma config change) and uploads need object storage. |
| B. Next.js + Supabase (Postgres, storage, auth) | Deployable from day one, but needs a Supabase account and keys before anything runs. |
| C. Admin-configurable form builder | Ruled out earlier: the fields are known and fixed, and structured records are worth more. |

**Chosen: A** (the user picked it).

## Decided how

- Next.js (App Router), TypeScript, Tailwind CSS.
- Prisma ORM with SQLite (`prisma/dev.db`).
- Uploads stored under `storage/uploads/` (gitignored), outside `public/`. They are served only through an authenticated route handler, with randomized file names.
- Applicants submit; admins approve; approval creates a Student. Fees and items are recorded over time as ledgers (both decided by the user).

## Data model (sketch)

- `Admin`: id, name, email (unique), passwordHash, active, createdAt
- `SchoolClass`: id, name (unique), feePerTerm (integer, smallest currency unit), active
- `ItemType`: id, name (unique), active
- `Setting`: key/value (currentTerm, currency)
- `Application`: id, reference (unique, human-friendly, e.g. `APP-2026-0042`), status (PENDING | APPROVED | REJECTED), student fields, requestedClassId, birthCertificatePath, medical fields, rejectionReason, reviewedById, reviewedAt, createdAt
- `EmergencyContact`: id, name, relationship, phone, email, and *either* applicationId or studentId
- `Student`: id, admissionNumber (unique, e.g. `STU-2026-0001`), student fields, classId, medical fields, birthCertificatePath, applicationId (unique), enrolledAt
- `FeePayment`: id, studentId, term, amount, datePaid, receiptNumber, note, recordedById, voidedAt, voidReason, createdAt
- `ItemIssued`: id, studentId, itemTypeId, quantity, dateGiven, note, recordedById, voidedAt, voidReason, createdAt

On approval, application data (including emergency contacts) is **copied** into the Student, in a single transaction. Later edits to the student do not change the original application.

**Fee status for the current term:** sum of non-voided payments where `term = currentTerm`, compared with the class's `feePerTerm`. 0 → Unpaid; at least the fee → Paid; anything between → Part-paid.

## Pages

Public:
- `/`: school landing page with an "Apply now" button
- `/apply`: multi-section application form (Student → Emergency contacts → Medical → Birth certificate → Review & submit)
- `/apply/submitted`: confirmation showing the reference number

Admin (all behind login):
- `/admin/login`
- `/admin`: dashboard with counts (pending applications, students, unpaid this term)
- `/admin/applications` and `/admin/applications/[id]`: review, approve, reject
- `/admin/students` and `/admin/students/[id]`: details, payments ledger, items log
- `/admin/settings`: classes, item types, current term, currency, admins

## Security

- Passwords hashed with bcrypt. Sessions use a signed, httpOnly cookie.
- Every admin page, server action and file route checks the session on the server, not only in middleware.
- Uploads are checked by size and actual file signature, not just extension.
- Input is validated with Zod on the server for every form.
- The first admin is created by a seed script from `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `.env`.

## Testing

- Vitest for server logic: validation, fee-status calculation, approval transaction, reference and admission-number generation.
- One Playwright end-to-end test of the main flow: apply → admin logs in → approves → records a payment → status shows Part-paid.

## Calls made by Claude (open to correction)

- Age is computed from date of birth.
- Admins can assign a different class from the one requested.
- Classes, their fees and item types are managed in settings, not hard-coded.
- Fee status is computed per term against a fee set on each class.
- Currency is a display setting. Amounts are stored as integers.
- Corrections void entries rather than delete them.
- No applicant status lookup or notifications in v1.

## Left to the builder

- Session library (e.g. `iron-session` or a `jose`-signed cookie).
- Form library and component styling details.
- Exact reference and admission-number formats, as long as they're unique and readable.
