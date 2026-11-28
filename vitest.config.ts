import { defineConfig } from "vitest/config";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/setup/global-setup.ts",
    fileParallelism: false,
    env: {
      DATABASE_URL: "file:./prisma/test.db",
      SESSION_SECRET: "test-secret-test-secret-test-secret-123",
    },
  },
});
