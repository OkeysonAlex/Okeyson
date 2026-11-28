import { execSync } from "node:child_process";

export async function setup() {
  execSync("npx prisma db push", {
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: "file:./prisma/test.db" },
  });
}
