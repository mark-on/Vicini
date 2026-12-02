import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

export function openDb(path: string) {
  const sqlite = new Database(path);
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  sqlite.pragma("journal_mode = WAL");
  return { sqlite, db: drizzle(sqlite) };
}

let connection: ReturnType<typeof openDb> | undefined;

export function getDb() {
  connection ??= openDb(process.env.DATABASE_URL || "./data/vicini.db");
  return connection.db;
}

export type Db = Pick<ReturnType<typeof getDb>, "select" | "insert" | "update" | "delete">;
