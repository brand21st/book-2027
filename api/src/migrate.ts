import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// The same relative path works from src/ and from dist/.
const folder = new URL("../../supabase/migrations/", import.meta.url);

/** The SQL files that build the database, oldest first. Supabase's own tool applies them to the real one. */
export async function migrationFiles() {
  const names = (await readdir(fileURLToPath(folder))).filter((n) => n.endsWith(".sql")).sort();
  return Promise.all(names.map(async (name) => ({ name, sql: await readFile(new URL(name, folder), "utf8") })));
}
