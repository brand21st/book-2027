import assert from "node:assert/strict";
import { after } from "node:test";
import { buildApp } from "../src/app.js";
import { openLocal, type LocalDb } from "../src/db.js";
import { importSamples } from "../src/samples/import.js";

export const PASSWORD = "test-password-1";
export type Cookies = Record<string, string>;
export const cookiesOf = (res: { cookies: { name: string; value: string }[] }): Cookies => Object.fromEntries(res.cookies.map((c) => [c.name, c.value]));

// Building the database is the slow part, so each test file does it once and every test gets a copy.
let template: Promise<LocalDb> | undefined;
const filled = async () => {
  const db = await openLocal();
  await importSamples(db, "2027-01-01", { bookings: false });
  return db;
};
after(async () => { await (await template)?.close(); });

export type TestApp = Awaited<ReturnType<typeof startApp>>;
/** The whole API on its own database, with the sample stays, no bookings, on 1 January 2027. */
export async function startApp() {
  const db = await (await (template ??= filled())).clone();
  let today = "2027-01-01";
  const sent: { phone: string; code: string }[] = [];
  const app = await buildApp(db, { today: () => today, admin: true, sendCode: async (phone, code) => { sent.push({ phone, code }); } });
  return {
    db,
    /** The codes guests would have got on WhatsApp. */
    sent,
    inject: app.inject,
    setToday(iso: string) { today = iso; },
    async signUp(email: string) {
      const res = await app.inject({ method: "POST", url: "/api/account", payload: { name: "Test Guest", email, password: PASSWORD } });
      assert.equal(res.statusCode, 201);
      return cookiesOf(res);
    },
    async close() { await app.close(); await db.close(); },
  };
}
