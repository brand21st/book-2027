import { createNestApp } from "./app.js";
import { codeSender } from "./code-sender.js";
import { todayInIndia } from "./dates.js";
import { openLocal, openPg } from "./db.js";
import { inApi } from "./env.js";
import { importSamples } from "./samples/import.js";

const production = process.env.NODE_ENV === "production";

async function openDatabase() {
  if (process.env.DATABASE_URL) {
    const db = openPg(process.env.DATABASE_URL);
    // Guests get a clear message while it's unreachable, so carry on, but say why here.
    await db.query("SELECT 1 FROM app.stays LIMIT 1").catch((error: Error) => console.error("The database isn't ready:", error.message));
    return db;
  }
  if (production) throw new Error("DATABASE_URL is missing. See api/.env.example.");
  console.log("DATABASE_URL isn't set, so this uses a local database.");
  const db = await openLocal(process.env.LOCAL_DB ?? inApi("data/pg"));
  await importSamples(db, todayInIndia());
  return db;
}

async function main() {
  // Codes in this window are only for trying things out.
  const sendCode = codeSender(process.env, process.argv.includes("--practice") && !production);
  const db = await openDatabase();
  const app = await createNestApp(db, { logger: true, secure: production, admin: process.argv.includes("--admin"), sendCode });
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
