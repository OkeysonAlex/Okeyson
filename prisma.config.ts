import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // CLI commands (db push, seed) use the direct connection; Neon's pooled one can't
    // run schema changes. `prisma generate` runs on every `npm install` and never
    // connects, so a placeholder lets installs succeed where no URL is set.
    url:
      process.env.DATABASE_URL_UNPOOLED ??
      process.env.DATABASE_URL ??
      "postgresql://placeholder:placeholder@localhost:5432/placeholder",
  },
});
