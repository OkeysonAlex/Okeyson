# Student Onboarding

A Next.js app for a school to take admission applications online, approve them into enrolled students, and track each student's fee payments and items given.

## Setup

Requires Node.js 20+.

```bash
npm install
cp .env.example .env      # then edit SESSION_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
npm run db:setup          # creates prisma/dev.db and the first admin
npm run dev
```

- Public site: http://localhost:3000 (the application form is at `/apply`)
- Admin: http://localhost:3000/admin, logging in with `ADMIN_EMAIL` / `ADMIN_PASSWORD`

## Tests

```bash
npm test          # unit/service tests (Vitest, uses prisma/test.db)
npm run test:e2e  # end-to-end (Playwright)
```
