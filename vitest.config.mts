import { config } from "dotenv";
import { defineConfig } from "vitest/config";

const env = config({ quiet: true }).parsed ?? {};
const testUrl = process.env.TEST_DATABASE_URL ?? env.TEST_DATABASE_URL;
const devUrls = [env.DATABASE_URL, env.DATABASE_URL_UNPOOLED, process.env.DATABASE_URL].filter(Boolean);

if (!testUrl) throw new Error("Set TEST_DATABASE_URL in .env (a separate Neon branch used only by tests)");
// Tests delete every row; refuse to run against the dev or live database.
if (devUrls.includes(testUrl)) throw new Error("TEST_DATABASE_URL must differ from DATABASE_URL");

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/setup/global-setup.ts",
    fileParallelism: false,
    // The database is remote, so allow for network round-trips.
    testTimeout: 30_000,
    hookTimeout: 60_000,
    env: {
      DATABASE_URL: testUrl,
      DATABASE_URL_UNPOOLED: testUrl,
      SESSION_SECRET: "test-secret-test-secret-test-secret-123",
    },
  },
});
