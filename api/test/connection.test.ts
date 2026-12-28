import assert from "node:assert/strict";
import { createServer, type AddressInfo, type Socket } from "node:net";
import { test } from "node:test";
import { BookingsStore } from "../src/bookings.store.js";
import { isUnreachable, openPg, type Db } from "../src/db.js";
import { startApp } from "./helpers.js";

/** A stand-in Postgres server that lets clients in, then does what the test says with each query. */
async function fakeServer(onQuery: (socket: Socket, sql: string) => void) {
  const message = (type: string, body: Buffer) => {
    const head = Buffer.alloc(5);
    head.write(type);
    head.writeInt32BE(body.length + 4, 1);
    return Buffer.concat([head, body]);
  };
  const ready = message("Z", Buffer.from("I"));
  const sockets = new Set<Socket>();
  const server = createServer((socket) => {
    sockets.add(socket);
    socket.on("error", () => {});
    let started = false;
    socket.on("data", (data: Buffer) => {
      if (!started) { started = true; socket.write(Buffer.concat([message("R", Buffer.alloc(4)), ready])); return; }
      if (data[0] === "Q".charCodeAt(0)) onQuery(socket, data.subarray(5, -1).toString());
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return {
    url: `postgresql://u:p@127.0.0.1:${(server.address() as AddressInfo).port}/x`,
    done: (socket: Socket) => socket.write(Buffer.concat([message("C", Buffer.from("BEGIN\0")), ready])),
    close: () => { for (const s of sockets) s.destroy(); server.close(); },
  };
}

test("a database that stops answering counts as unreachable instead of hanging", { timeout: 5000 }, async () => {
  const server = await fakeServer(() => {});
  const db = openPg(server.url, 200);
  await assert.rejects(db.query("SELECT 1"), isUnreachable);
  await assert.rejects(db.tx((t) => t.query("SELECT 1")), isUnreachable);
  server.close();
  await db.close();
});

test("losing the connection halfway through a transaction is an error, not a crash", { timeout: 5000 }, async () => {
  const server = await fakeServer((socket) => server.done(socket));
  const db = openPg(server.url, 1000);
  await assert.rejects(db.tx(async (t) => {
    await t.query("SELECT 1");
    server.close();
    await new Promise((done) => setTimeout(done, 100));
    await t.query("SELECT 1");
  }), isUnreachable);
  await db.close();
});

const failing = (db: Db, code: string, times: number): Db & { tries: number } => ({
  ...db, tries: 0,
  async query(sql, params) {
    if (sql.includes("INSERT INTO app.bookings") && this.tries++ < times) throw Object.assign(new Error("simulated"), { code });
    return db.query(sql, params);
  },
});

test("a booking that Postgres stops to break a deadlock is tried again", async () => {
  const app = await startApp();
  await app.signUp("guest@example.com");
  const [user] = await app.db.query<{ id: string; name: string; email: string }>("SELECT id, name, email FROM app.profiles");
  const [stay] = await app.db.query<{ id: string }>("SELECT id FROM app.stays WHERE slug = 'saltline-house'");
  const quote = { checkIn: "2027-01-10", checkOut: "2027-01-13", nights: 3, nightly: 1, subtotal: 3, cleaning: 0, service: 0, total: 3 };
  const book = (db: Db) => new BookingsStore(db).book({ stayId: stay!.id, slug: "saltline-house", guests: 2, user: user!, quote });
  assert.match((await book(failing(app.db, "40P01", 1)))!.reference, /^OT-/);
  assert.equal(await book(failing(app.db, "40P01", 1)), null);
  await assert.rejects(book(failing(app.db, "40P01", 9)), /simulated/);
  await app.close();
});

test("a booking that may or may not have been saved sends the guest to My bookings", async () => {
  const app = await startApp();
  const cookies = await app.signUp("guest@example.com");
  const { query } = app.db;
  app.db.query = async (sql, params) => {
    if (sql.includes("INSERT INTO app.bookings")) throw new Error("Query read timeout");
    return query(sql, params);
  };
  const res = await app.inject({ method: "POST", url: "/api/bookings", cookies, payload: { listing: "saltline-house", checkIn: "2027-01-10", checkOut: "2027-01-13", guests: 2 } });
  assert.deepEqual([res.statusCode, res.json().error], [503, "We couldn't confirm that booking. Please check My bookings before you try again."]);
  await app.close();
});

test("an address that would turn off the security check is refused, except on this computer", async () => {
  for (const mode of ["disable", "no-verify", "allow", "prefer", "require", "verify-ca"])
    assert.throws(() => openPg(`postgresql://u:p@db.example.com:5432/x?sslmode=${mode}`), /sslmode/, mode);
  for (const url of ["postgresql://u:p@db.example.com:5432/x", "postgresql://u:p@db.example.com:5432/x?sslmode=verify-full", "postgresql://u:p@127.0.0.1:5432/x?sslmode=disable"])
    await openPg(url).close();
});

test("a problem with the address never repeats the password", () => {
  assert.throws(() => openPg("postgresql://u:s3cret#@db.example.com/x"), (error: Error) => /DATABASE_URL/.test(error.message) && !/s3cret/.test(error.message + String(error.cause)));
});
