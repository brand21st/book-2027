import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { cookiesOf, PASSWORD, startApp, type TestApp } from "./helpers.js";

let app: TestApp;
beforeEach(async () => { app = await startApp(); await app.signUp("guest@example.com"); });
afterEach(() => app.close());
const logIn = (email: string, password: string) => app.inject({ method: "POST", url: "/api/session", payload: { email, password } });

test("sign-up checks its input and refuses a used email in any case", async () => {
  const send = (over: object) => app.inject({ method: "POST", url: "/api/account", payload: { name: "New", email: "new@example.com", password: PASSWORD, ...over } });
  for (const over of [{ email: "nope" }, { name: "   " }, { password: "short" }]) assert.equal((await send(over)).statusCode, 400);
  assert.equal((await send({ email: "GUEST@example.com" })).statusCode, 409);
});

test("log in, stay logged in, log out", async () => {
  const wrong = await logIn("guest@example.com", "not-the-password");
  const unknown = await logIn("nobody@example.com", PASSWORD);
  assert.deepEqual([wrong.statusCode, unknown.statusCode], [401, 401]);
  assert.equal(wrong.body, unknown.body);

  const res = await logIn("Guest@Example.com", PASSWORD);
  assert.equal(res.statusCode, 200);
  assert.equal(res.json().password, undefined);
  assert.match(String(res.headers["set-cookie"]), /HttpOnly.*SameSite=Lax/);
  const cookies = cookiesOf(res);
  assert.equal((await app.inject({ url: "/api/account", cookies })).json().email, "guest@example.com");
  assert.equal((await app.inject({ method: "DELETE", url: "/api/session", cookies })).statusCode, 204);
  assert.equal((await app.inject({ url: "/api/account", cookies })).statusCode, 401);
});

test("password guessing is slowed down for each account", async () => {
  for (let i = 0; i < 10; i++) assert.equal((await logIn("guest@example.com", "bad-guess")).statusCode, 401);
  const blocked = await logIn("guest@example.com", PASSWORD);
  assert.equal(blocked.statusCode, 429);
  assert.match(blocked.json().error, /wait/);
  assert.equal((await logIn("other@example.com", "bad-guess")).statusCode, 401);
});

test("an expired session no longer works, and tokens aren't stored as they are", async () => {
  const cookies = cookiesOf(await logIn("guest@example.com", PASSWORD));
  const token = cookies.otla_session!;
  assert.deepEqual(await app.db.query("SELECT 1 FROM app.sessions WHERE token = $1", [token]), []);
  await app.db.query("UPDATE app.sessions SET expires_at = now() - interval '1 minute'");
  assert.equal((await app.inject({ url: "/api/account", cookies })).statusCode, 401);
});
