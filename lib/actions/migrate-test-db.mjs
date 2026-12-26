import { readFileSync, readdirSync } from "node:fs";

export function migrateTestDatabase(db) {
  const migrations = new URL("../../prisma/migrations/", import.meta.url);
  for (const name of readdirSync(migrations)
    .filter((name) => /^\d/.test(name))
    .sort()) {
    db.exec(readFileSync(new URL(`${name}/migration.sql`, migrations), "utf8"));
  }
}
