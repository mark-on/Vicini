import { generateSQLiteDrizzleJson, generateSQLiteMigration } from "drizzle-kit/api";
import { openDb } from "./client";
import * as schema from "./schema";
import { seedDemo } from "./seed";

export async function resetDemoDatabase(path: string, reference: string) {
  const empty = await generateSQLiteDrizzleJson({});
  const current = await generateSQLiteDrizzleJson(schema);
  const statements = await generateSQLiteMigration(empty, current);
  const { db, sqlite } = openDb(path);
  try {
    sqlite.pragma("foreign_keys = OFF");
    sqlite.transaction(() => {
      const tables = sqlite.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[];
      for (const { name } of tables) sqlite.exec('DROP TABLE "' + name.replaceAll('"', '""') + '"');
      sqlite.exec(statements.join("\n"));
      seedDemo(db, reference);
    }).immediate();
    sqlite.pragma("foreign_keys = ON");
    if ((sqlite.pragma("foreign_key_check") as unknown[]).length) throw new Error("Demo foreign key check failed");
  } finally {
    sqlite.close();
  }
}
