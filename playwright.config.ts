import { defineConfig, devices } from "@playwright/test";
import { config } from "dotenv";

const env = config({ quiet: true }).parsed ?? {};
const testUrl = process.env.TEST_DATABASE_URL ?? env.TEST_DATABASE_URL;
if (!testUrl) throw new Error("Set TEST_DATABASE_URL in .env (a separate Neon branch used only by tests)");
if (testUrl === env.DATABASE_URL) throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL");

const PORT = 3200;
export const E2E_ADMIN = { email: "e2e-admin@school.test", password: "e2e-password-123" };

export default defineConfig({
  testDir: "e2e",
  timeout: 240_000,
  // The dev server compiles each page on first visit, and the Neon test database is a
  // long network hop from a local machine (about 0.2 s per query), so allow plenty of time.
  expect: { timeout: 45_000 },
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Runs against the Neon test branch. db push is non-destructive; tests use unique names.
    command: `npx prisma db push && npx prisma db seed && npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 180_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: testUrl,
      DATABASE_URL_UNPOOLED: testUrl,
      UPLOAD_DIR: "storage/e2e-uploads",
      SEED_DEMO: "1",
      ADMIN_EMAIL: E2E_ADMIN.email,
      ADMIN_PASSWORD: E2E_ADMIN.password,
    },
  },
});
