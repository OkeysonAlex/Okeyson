import { execSync } from "node:child_process";

export async function setup() {
  // Vitest's `test.env` isn't applied to globalSetup, so pass the test URL explicitly.
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set");
  execSync("npx prisma db push", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: url, DATABASE_URL_UNPOOLED: url },
  });
}
