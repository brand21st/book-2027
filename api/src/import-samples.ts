import { todayInIndia } from "./dates.js";
import { openPg } from "./db.js";
import "./env.js";
import { importSamples } from "./samples/import.js";

// Puts the invented stays into the database in DATABASE_URL. Safe to repeat.
async function main() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing. See api/.env.example.");
  const db = openPg(process.env.DATABASE_URL, 30_000);
  try {
    const added = await importSamples(db, todayInIndia());
    console.log(`Added ${added.stays} stays and ${added.bookings} bookings.`);
  } finally {
    await db.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
