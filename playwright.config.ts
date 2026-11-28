import { defineConfig, devices } from "@playwright/test";

const PORT = 3200;
export const E2E_ADMIN = { email: "e2e-admin@school.test", password: "e2e-password-123" };

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  // The dev server compiles each page on first visit, which can take several seconds.
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // db push is non-destructive; tests use unique names so they don't need an empty database.
    command: `npx prisma db push && npx prisma db seed && npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: "file:./prisma/e2e.db",
      UPLOAD_DIR: "storage/e2e-uploads",
      SEED_DEMO: "1",
      ADMIN_EMAIL: E2E_ADMIN.email,
      ADMIN_PASSWORD: E2E_ADMIN.password,
    },
  },
});
