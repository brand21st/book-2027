import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { buildApp } from "../src/app.js";
import { codeSender, type SendCode } from "../src/code-sender.js";
import { indianMobile } from "../src/phone.js";
import type { PhoneState, Quote } from "../src/types.js";
import { startApp, type Cookies, type TestApp } from "./helpers.js";

let app: TestApp;
let guest: Cookies;
beforeEach(async () => { app = await startApp(); guest = await app.signUp("guest@example.com"); });
afterEach(() => app.close());

const TYPED = "098470 12345";
const PHONE = "+919847012345";
const ask = (phone = TYPED, cookies = guest) => app.inject({ method: "POST", url: "/api/account/phone", cookies, payload: { phone } });
const confirm = (code: string, cookies = guest) => app.inject({ method: "POST", url: "/api/account/phone/confirm", cookies, payload: { code } });
const state = async (cookies = guest) => (await app.inject({ url: "/api/account/phone", cookies })).json() as PhoneState;
const lastCode = () => app.sent.at(-1)!.code;
const wrong = (code: string) => String((Number(code) + 1) % 1_000_000).padStart(6, "0");
/** As if everything so far happened earlier. */
const later = (time: string) => app.db.query("UPDATE app.phone_codes SET created_at = created_at - $1::interval, expires_at = expires_at - $1::interval", [time]);
const errorOf = (res: { json(): unknown }) => (res.json() as { error: string }).error;

test("Indian mobile numbers are understood however they're typed, and others aren't", () => {
  for (const typed of ["9847012345", "098470 12345", "+91 98470-12345", "919847012345", "(98470) 12345"]) assert.equal(indianMobile(typed), PHONE, typed);
  for (const typed of ["", "12345", "0484 2345678", "+1 984 701 2345", "+98470 12345", "98470 12345 6", "98470x12345", "5847012345"]) assert.equal(indianMobile(typed), null, typed);
});

test("the right code confirms the number, and the code works once", async () => {
  assert.deepEqual(await state(), { phone: null, available: true });
  const res = await ask();
  assert.equal(res.statusCode, 202, res.body);
  assert.deepEqual(res.json(), { phone: PHONE });
  assert.match(lastCode(), /^\d{6}$/);
  assert.equal(app.sent.at(-1)!.phone, PHONE);
  assert.equal((await state()).phone, null, "not saved before it's confirmed");
  assert.deepEqual((await confirm(lastCode())).json(), { phone: PHONE, available: true });
  assert.equal((await state()).phone, PHONE);
  assert.equal((await confirm(lastCode())).statusCode, 400);
});

test("stays the owner booked for that number lower the guest's price once it's confirmed", async () => {
  for (const n of [1, 2]) await app.db.query("INSERT INTO app.bookings (reference, stay_id, contact_name, contact_phone, made_by_owner, check_in, check_out, guests, status) SELECT $1, id, 'T. Guest', '98470-12345', true, $2, $3, 2, 'confirmed' FROM app.stays WHERE slug = 'the-net-loft'", [`OWN-${n}`, `2026-12-0${n}`, `2026-12-0${n + 1}`]);
  const discount = async () => ((await app.inject({ url: "/api/listings/saltline-house/quote?checkIn=2027-01-10&checkOut=2027-01-13", cookies: guest })).json() as Quote).discount?.amount ?? 0;
  await ask();
  assert.equal(await discount(), 0);
  await confirm(lastCode());
  assert.ok(await discount() > 0);
});

test("five wrong tries end a code, even for someone who then has it right", async () => {
  await ask();
  const code = lastCode();
  assert.equal(errorOf(await confirm(wrong(code))), "That code isn't right. You have 4 tries left.");
  for (let i = 0; i < 4; i++) assert.equal((await confirm(wrong(code))).statusCode, 400);
  assert.equal(errorOf(await confirm(code)), "That code has ended. Ask for a new one.");
  assert.equal((await state()).phone, null);
});

test("guesses sent all at once still get only five tries", async () => {
  await ask();
  const code = lastCode();
  const answers = await Promise.all(Array.from({ length: 12 }, () => confirm(wrong(code))));
  assert.equal(answers.filter((r) => errorOf(r).startsWith("That code isn't right")).length, 5);
});

test("a code ends after ten minutes, and when a newer one is sent", async () => {
  await ask();
  const first = lastCode();
  await later("2 minutes");
  await ask();
  if (first !== lastCode()) assert.equal((await confirm(first)).statusCode, 400);
  await later("11 minutes");
  assert.equal(errorOf(await confirm(lastCode())), "That code has ended. Ask for a new one.");
});

test("codes are never stored as they are", async () => {
  await ask();
  const [row] = await app.db.query<{ hash: string }>("SELECT hash FROM app.phone_codes");
  assert.ok(row!.hash.length > 64 && !row!.hash.includes(lastCode()));
});

test("a number belongs to one account, which only someone holding the phone finds out", async () => {
  await ask();
  await confirm(lastCode());
  const other = await app.signUp("other@example.com");
  await later("2 minutes");
  assert.equal((await ask(TYPED, other)).statusCode, 202);
  const res = await confirm(lastCode(), other);
  assert.equal(res.statusCode, 409);
  assert.equal(errorOf(res), "That number is already confirmed on another account.");
  assert.equal((await state(other)).phone, null);
});

test("a guest can change their number, and keeps the old one until then", async () => {
  await ask();
  await confirm(lastCode());
  await later("2 minutes");
  await ask("90000 11111");
  assert.equal((await state()).phone, PHONE);
  await confirm(lastCode());
  assert.equal((await state()).phone, "+919000011111");
});

test("one code a minute and five a day for each account", async () => {
  assert.equal((await ask()).statusCode, 202);
  const soon = await ask();
  assert.equal(soon.statusCode, 429);
  assert.match(errorOf(soon), /minute/);
  for (let i = 1; i < 5; i++) { await later("2 minutes"); assert.equal((await ask(`98470 1234${i}`)).statusCode, 202); }
  await later("2 minutes");
  assert.match(errorOf(await ask("98470 12349")), /tomorrow/);
  assert.equal(app.sent.length, 5);
  await later("1 day");
  assert.equal((await ask()).statusCode, 202);
});

test("a number gets five codes a day, however many accounts ask", async () => {
  for (let i = 0; i < 5; i++) assert.equal((await ask(TYPED, await app.signUp(`g${i}@example.com`))).statusCode, 202);
  assert.equal((await ask()).statusCode, 429);
  assert.equal((await ask("90000 11111")).statusCode, 202);
});

test("asking several times at once sends one code", async () => {
  const answers = await Promise.all(Array.from({ length: 6 }, () => ask()));
  assert.equal(answers.filter((r) => r.statusCode === 202).length, 1);
  assert.equal(app.sent.length, 1);
});

test("only so many codes go out in a day", async () => {
  await app.db.query("INSERT INTO app.phone_codes (profile_id, phone, hash, expires_at, created_at) SELECT p.id, '+9190000' || n, 'x', now(), now() - interval '1 hour' FROM app.profiles p, generate_series(10000, 10199) n WHERE p.email = 'guest@example.com'");
  const other = await app.signUp("other@example.com");
  assert.equal((await ask(TYPED, other)).statusCode, 429);
  assert.equal(app.sent.length, 0);
});

test("wrong input and people who aren't logged in are refused", async () => {
  assert.equal(errorOf(await ask("12345")), "Enter a 10-digit Indian mobile number.");
  assert.equal((await confirm("12")).statusCode, 400);
  assert.equal((await confirm("123456")).statusCode, 400);
  for (const [method, url] of [["GET", ""], ["POST", ""], ["POST", "/confirm"]] as const) assert.equal((await app.inject({ method, url: `/api/account/phone${url}`, ...(method === "POST" && { payload: { phone: TYPED, code: "123456" } }) })).statusCode, 401);
  assert.equal(app.sent.length, 0);
});

test("a code that couldn't be sent doesn't work, and the guest is told", async () => {
  let seen = "";
  const failing: SendCode = async (_phone, code) => { seen = code; throw new Error("Meta said no"); };
  const broken = await buildApp(app.db, { today: () => "2027-01-01", sendCode: failing });
  const res = await broken.inject({ method: "POST", url: "/api/account/phone", cookies: guest, payload: { phone: TYPED } });
  assert.equal(res.statusCode, 503);
  assert.equal(errorOf(res), "We couldn't send the code. Please try again in a minute.");
  assert.equal((await broken.inject({ method: "POST", url: "/api/account/phone/confirm", cookies: guest, payload: { code: seen } })).statusCode, 400);
  await broken.close();
});

test("without a way to send codes, or with levels off, it isn't offered", async () => {
  const plain = await buildApp(app.db, { today: () => "2027-01-01" });
  assert.deepEqual((await plain.inject({ url: "/api/account/phone", cookies: guest })).json(), { phone: null, available: false });
  assert.equal((await plain.inject({ method: "POST", url: "/api/account/phone", cookies: guest, payload: { phone: TYPED } })).statusCode, 503);
  await plain.close();
  await app.db.query(`INSERT INTO app.site_settings (key, value) VALUES ('loyalty', '{"on":false,"tiers":[]}') ON CONFLICT (key) DO UPDATE SET value = excluded.value`);
  assert.equal((await state()).available, false);
});

const SETTINGS = { WHATSAPP_ACCESS_TOKEN: "secret-token", WHATSAPP_PHONE_NUMBER_ID: "555", WHATSAPP_CODE_TEMPLATE: "otla_code" };

test("WhatsApp gets the message the way Meta asks for it", async () => {
  const calls: { url: string; init: RequestInit }[] = [];
  const send = codeSender(SETTINGS, false, async (url, init) => { calls.push({ url: String(url), init: init! }); return new Response("{}"); })!;
  await send(PHONE, "012345");
  assert.match(calls[0]!.url, /^https:\/\/graph\.facebook\.com\/v\d+\.0\/555\/messages$/);
  assert.equal(new Headers(calls[0]!.init.headers).get("authorization"), "Bearer secret-token");
  assert.deepEqual(JSON.parse(String(calls[0]!.init.body)), {
    messaging_product: "whatsapp", recipient_type: "individual", to: "919847012345", type: "template",
    template: { name: "otla_code", language: { code: "en" }, components: [
      { type: "body", parameters: [{ type: "text", text: "012345" }] },
      { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: "012345" }] },
    ] },
  });
});

test("a refusal from Meta is reported without the number, the code or the token", async () => {
  const send = codeSender(SETTINGS, false, async () => new Response(JSON.stringify({ error: { code: 131026, message: `Can't reach ${PHONE}` } }), { status: 400 }))!;
  await assert.rejects(send(PHONE, "012345"), (e: Error) => /131026/.test(e.message) && !/98470|012345|secret/.test(e.message));
});

test("half-filled settings stop the start, and practice mode is only for when there are none", () => {
  assert.throws(() => codeSender({ WHATSAPP_ACCESS_TOKEN: "x" }, true), /WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_CODE_TEMPLATE/);
  assert.equal(codeSender({}, false), undefined);
  assert.equal(typeof codeSender({}, true), "function");
});
