import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createNestApp } from "./app.js";
import { listings } from "./data.js";
import { todayInIndia } from "./dates.js";
import { createStore } from "./store.js";

const store = createStore(process.env.DB_FILE ?? join(dirname(fileURLToPath(import.meta.url)), "..", "data", "otla.db"));
store.seed(listings.map((l) => l.slug), todayInIndia());

async function main() {
  const app = await createNestApp(store, { logger: true, secure: process.env.NODE_ENV === "production" });
  app.enableShutdownHooks();
  app.getHttpAdapter().getInstance().addHook("onClose", async () => store.close());
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.once(signal, () => void app.close().then(() => process.exit(0)));
  }
  await app.listen(Number(process.env.PORT ?? 4100), process.env.HOST ?? "127.0.0.1");
}

void main();
