import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // `prisma generate` runs on every `npm install` (postinstall) and doesn't need a
    // database, so fall back to the default path when DATABASE_URL isn't set, e.g. on a
    // build server without a .env file. Commands that touch the database use this URL.
    url: process.env.DATABASE_URL ?? "file:./prisma/dev.db",
  },
});
