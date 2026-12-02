# Student Onboarding

A Next.js app for a school to take admission applications online, approve them into enrolled students, and track each student's fee payments and items given (uniform, books, …) over time.

## What it does

- **Public application form** (`/apply`):
  - Student details, emergency contacts, medical info and a birth certificate upload (PDF/JPG/PNG, max 5 MB).
  - The applicant gets a reference number such as `APP-2026-0001`.
- **Admin area** (`/admin`, login required):
  - **Applications:** approve into a class or reject with a reason. Approving creates a student with an admission number such as `STU-2026-0001`.
  - **Students:** search and filter, and edit details, contacts and medical info.
  - **Fee payments:** a ledger per student. Status for the current term (Paid / Part-paid / Unpaid) is calculated from payments and the class fee.
  - **Items given:** a dated log per student.
  - Wrong payment and item entries are voided with a reason, never deleted.
  - **Settings:** current term, currency symbol, classes and fees, item types, admin users.

Data lives in Postgres (Neon). Birth certificates are stored privately: in Vercel Blob when deployed, or under `storage/uploads/` when running locally without a Blob token. Only logged-in admins can view them.

## Setup

You need Node.js 20+ and a Neon Postgres database with three branches:

- `main`: the live site (Vercel connects this automatically)
- `dev`: your computer
- `test`: the automated tests, which delete its data

```bash
npm install
cp .env.example .env      # fill in the Neon URLs, SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:setup          # creates the tables and the first admin (safe to re-run)
npm run dev
```

- Public site: http://localhost:3000
- Admin: http://localhost:3000/admin

First steps after logging in: open **Settings**, set the current term and currency, and add your classes (with fee per term) and item types. The application form only lists active classes.

## Deploying (Vercel)

The Vercel project needs these environment variables:

- `DATABASE_URL`, `DATABASE_URL_UNPOOLED` and `BLOB_READ_WRITE_TOKEN`: added automatically when the Neon database and Blob store are connected to the project.
- `SESSION_SECRET`, `NEXT_PUBLIC_SCHOOL_NAME`: add these yourself.

Schema changes are not applied during deploys. After changing `prisma/schema.prisma`, apply it to the live database once by running `npx prisma db push` with `DATABASE_URL_UNPOOLED` set to the `main` branch's direct connection string.

## Tests

```bash
npm test                          # service/unit tests (Vitest, against TEST_DATABASE_URL)
npx playwright install chromium   # once
npm run test:e2e                  # end-to-end (Playwright, against TEST_DATABASE_URL, port 3200)
```

Both refuse to run if `TEST_DATABASE_URL` is missing or the same as `DATABASE_URL`.

## Stack

Next.js 16 (App Router, server actions), TypeScript, Tailwind CSS 4, Prisma 7 + Postgres (pg adapter, Neon), Vercel Blob, Zod, iron-session, bcryptjs.
