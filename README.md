# Student Onboarding

A Next.js app for a school to take admission applications online, approve them into enrolled students, and track each student's fee payments and items given (uniform, books, …) over time.

## What it does

- **Public application form** (`/apply`): student details, emergency contacts, medical info and a birth certificate upload (PDF/JPG/PNG, max 5 MB). The applicant gets a reference number such as `APP-2026-0001`.
- **Admin area** (`/admin`, login required):
  - **Applications:** review, then approve into a class (creating a student with an admission number such as `STU-2026-0001`) or reject with a reason.
  - **Students:** search and filter, edit details, contacts and medical info.
  - **Fee payments:** a ledger per student. Status for the current term (Paid / Part-paid / Unpaid) is calculated from the payments and the class fee.
  - **Items given:** a dated log per student.
  - Wrong entries are **voided with a reason**, never deleted.
  - **Settings:** current term, currency symbol, classes and fees, item types, admin users.

Birth certificates are stored in `storage/uploads/` (outside `public/`) and are only served to logged-in admins.

## Setup

Requires Node.js 20+.

```bash
npm install
cp .env.example .env      # then set SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:setup          # creates prisma/dev.db and the first admin
npm run dev
```

- Public site: http://localhost:3000
- Admin: http://localhost:3000/admin

First steps after logging in: go to **Settings**, set the current term and currency, and add your classes (with fee per term) and item types. The application form only lists active classes.

`npm run db:setup` is safe to run again: it never overwrites existing data. Run `SEED_DEMO=1 npm run db:seed` to add a sample class ("Primary 1") and item ("Uniform").

## Tests

```bash
npm test                          # service/unit tests (Vitest, uses prisma/test.db)
npx playwright install chromium   # once
npm run test:e2e                  # end-to-end (Playwright, uses prisma/e2e.db on port 3200)
```

## Stack

Next.js 16 (App Router, server actions), TypeScript, Tailwind CSS 4, Prisma 7 + SQLite (better-sqlite3 adapter), Zod, iron-session, bcryptjs.

To host on a serverless platform later, move the database to hosted Postgres (change the Prisma datasource and adapter) and the uploads in `src/server/uploads.ts` to object storage.
