import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { mkdirSync } from "node:fs";
import { resetDemoDatabase } from "../src/db/reset";
import { localDate } from "../src/domain/profile";

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  if (process.env.DEMO_MODE !== "true") throw new Error("Il reset richiede DEMO_MODE=true. Arresta prima il server demo.");
  const path = resolve(process.env.DATABASE_URL || "./data/vicini.db");
  if (!path.endsWith(".db") || path === resolve("/")) throw new Error("Scegli un file demo con estensione .db.");
  const reference = process.env.VICINI_SEED_DATE ?? localDate("Europe/Rome");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(reference) || new Date(reference).toISOString().slice(0, 10) !== reference) throw new Error("VICINI_SEED_DATE non valida.");
  mkdirSync(dirname(path), { recursive: true });
  await resetDemoDatabase(path, reference);
  console.log("Demo ripristinata:", path, "riferimento", reference);

}
main().catch((error) => { console.error(error); process.exitCode = 1; });
