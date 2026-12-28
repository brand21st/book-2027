import { createHash, randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { addDays } from "./dates.js";
import type { Booking, DateRange, Quote, User } from "./types.js";

export const SESSION_DAYS = 30;
// Only the hash is stored, so a leaked database can't be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");
const toUser = (row: Record<string, unknown>): User => ({ id: Number(row.id), name: String(row.name), email: String(row.email) });

export type Store = ReturnType<typeof createStore>;

export function createStore(file: string) {
  if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
  // During a restart the old process may still hold the file for a moment, so wait for it.
  const db = new DatabaseSync(file, { timeout: 5000 });
  // Fewer disk syncs per save than the default journal, and just as durable.
  db.exec("PRAGMA journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id       INTEGER PRIMARY KEY,
      name     TEXT NOT NULL,
      email    TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token   TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS bookings (
      reference TEXT PRIMARY KEY,
      listing   TEXT NOT NULL,
      check_in  TEXT NOT NULL,
      check_out TEXT NOT NULL,
      guests    INTEGER NOT NULL,
      name      TEXT NOT NULL,
      email     TEXT NOT NULL,
      total     INTEGER NOT NULL,
      created   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS by_listing ON bookings (listing, check_in);
  `);

  // Databases made before accounts existed don't have these two columns yet.
  const columns = new Set(db.prepare("PRAGMA table_info(bookings)").all().map((c) => c.name));
  if (!columns.has("user_id")) db.exec("ALTER TABLE bookings ADD COLUMN user_id INTEGER REFERENCES users(id)");
  if (!columns.has("cancelled")) db.exec("ALTER TABLE bookings ADD COLUMN cancelled TEXT");

  // Availability check and insert are one statement, so two people can't take the same night.
  const insert = db.prepare(`
    INSERT INTO bookings (reference, listing, check_in, check_out, guests, name, email, total, user_id)
    SELECT :reference, :listing, :checkIn, :checkOut, :guests, :name, :email, :total, :userId
    WHERE NOT EXISTS (
      SELECT 1 FROM bookings
      WHERE listing = :listing AND cancelled IS NULL AND check_in < :checkOut AND check_out > :checkIn
    )
  `);
  const ranges = db.prepare(`
    SELECT check_in AS checkIn, check_out AS checkOut FROM bookings
    WHERE listing = ? AND cancelled IS NULL AND check_out > ? ORDER BY check_in
  `);
  const busy = db.prepare(`
    SELECT DISTINCT listing FROM bookings WHERE cancelled IS NULL AND check_in < ? AND check_out > ?
  `);

  return {
    book(input: { listing: string; guests: number; user: User; quote: Quote }): Booking | null {
      const { listing, guests, user, quote } = input;
      const reference = `OT-${randomBytes(4).toString("hex").toUpperCase()}`;
      const { changes } = insert.run({
        reference, listing, guests, name: user.name, email: user.email, userId: user.id,
        checkIn: quote.checkIn, checkOut: quote.checkOut, total: quote.total,
      });
      return Number(changes) === 1 ? { ...quote, reference, listing, guests, name: user.name } : null;
    },
    booked: (listing: string, from: string): DateRange[] =>
      ranges.all(listing, from).map((r) => ({ checkIn: String(r.checkIn), checkOut: String(r.checkOut) })),
    busyListings: (checkIn: string, checkOut: string) =>
      new Set(busy.all(checkOut, checkIn).map((r) => String(r.listing))),
    bookingsOf: (userId: number) =>
      db.prepare("SELECT reference, listing, check_in, check_out, guests, total, cancelled FROM bookings WHERE user_id = ? ORDER BY check_in").all(userId)
        .map((r) => ({
          reference: String(r.reference), listing: String(r.listing), checkIn: String(r.check_in), checkOut: String(r.check_out),
          guests: Number(r.guests), total: Number(r.total), cancelled: r.cancelled !== null,
        })),
    /** Only the owner can cancel, and only before the first day. */
    cancel: (reference: string, userId: number, today: string) =>
      Number(db.prepare("UPDATE bookings SET cancelled = CURRENT_TIMESTAMP WHERE reference = ? AND user_id = ? AND cancelled IS NULL AND check_in > ?")
        .run(reference, userId, today).changes) === 1,

    addUser(name: string, email: string, password: string): User | null {
      const row = db.prepare("INSERT INTO users (name, email, password) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id, name, email").get(name, email, password);
      return row ? toUser(row) : null;
    },
    findLogin(email: string) {
      const row = db.prepare("SELECT id, name, email, password FROM users WHERE email = ?").get(email);
      return row && { user: toUser(row), password: String(row.password) };
    },
    startSession(userId: number) {
      const token = randomBytes(32).toString("base64url");
      db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
      db.prepare("INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)").run(hashToken(token), userId, Date.now() + SESSION_DAYS * 86_400_000);
      return token;
    },
    sessionUser(token: string): User | null {
      const row = db.prepare("SELECT u.id, u.name, u.email FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ? AND s.expires > ?").get(hashToken(token), Date.now());
      return row ? toUser(row) : null;
    },
    endSession: (token: string) => void db.prepare("DELETE FROM sessions WHERE token = ?").run(hashToken(token)),

    /** Gives any listing that has never been booked a few sample stays, so its calendar isn't empty. */
    seed(slugs: string[], today: string) {
      const known = new Set(db.prepare("SELECT DISTINCT listing FROM bookings").all().map((r) => String(r.listing)));
      slugs.forEach((listing, i) => {
        if (known.has(listing)) return;
        for (const [start, nights] of [[3 + (i % 5), 2 + (i % 3)], [17 + (i % 6), 3], [38 + i, 4]]) {
          insert.run({
            reference: `SAMPLE-${listing}-${start}`, listing, guests: 2, name: "Sample stay", email: "sample@example.com", userId: null,
            checkIn: addDays(today, start!), checkOut: addDays(today, start! + nights!), total: 0,
          });
        }
      });
    },
    close: () => db.close(),
  };
}
