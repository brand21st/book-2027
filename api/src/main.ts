import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createNestApp } from "./app.js";
import { todayInIndia } from "./dates.js";
import { openLocal, openPg } from "./db.js";
import { importSamples } from "./samples/import.js";

const inApi = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
if (existsSync(inApi(".env"))) process.loadEnvFile(inApi(".env"));
const production = process.env.NODE_ENV === "production";

async function openDatabase() {
  if (process.env.DATABASE_URL) return openPg(process.env.DATABASE_URL);
  if (production) throw new Error("DATABASE_URL is missing. See api/.env.example.");
  console.log("DATABASE_URL isn't set, so this uses a local database.");
  const db = await openLocal(process.env.LOCAL_DB ?? inApi("data/pg"));
  await importSamples(db, todayInIndia());
  return db;
}

async function main() {
  const db = await openDatabase();
  const app = await createNestApp(db, { logger: true, secure: production });
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().addHook("onClose", () => db.close());
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => void app.close().then(() => process.exit(0)));
  }
  await app.listen(Number(process.env.PORT ?? 4100), process.env.HOST ?? "127.0.0.1");
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
