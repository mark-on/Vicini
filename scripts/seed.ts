import { existsSync } from "node:fs";
import { openDb } from "../src/db/client";
import { seedDemo } from "../src/db/seed";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { db, sqlite } = openDb(process.env.DATABASE_URL || "./data/vicini.db");
const reference = process.env.VICINI_SEED_DATE ?? new Date().toISOString().slice(0, 10);
try {
  seedDemo(db, reference);
  console.log("Seed Vicini pronto, data di riferimento:", reference);
} finally {
  sqlite.close();
}
