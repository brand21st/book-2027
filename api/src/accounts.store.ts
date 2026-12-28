import { createHash, randomBytes } from "node:crypto";
import type { Db } from "./db.js";
import type { User } from "./types.js";

export const SESSION_DAYS = 30;
// Only the hash is stored, so a leaked database can't be used to log in.
const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export class AccountsStore {
  constructor(private readonly db: Db) {}

  /** Null when there's already an account with that email. */
  async add(name: string, email: string, hash: string): Promise<User | null> {
    const [user] = await this.db.query<User>(`
      WITH added AS (INSERT INTO app.profiles (name, email) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING RETURNING id, name, email),
           secret AS (INSERT INTO app.passwords (profile_id, hash) SELECT id, $3 FROM added)
      SELECT id, name, email FROM added`, [name, email, hash]);
    return user ?? null;
  }

  async findLogin(email: string): Promise<{ user: User; password: string } | null> {
    const [row] = await this.db.query<User & { hash: string }>(
      "SELECT p.id, p.name, p.email, w.hash FROM app.profiles p JOIN app.passwords w ON w.profile_id = p.id WHERE p.email = $1", [email]);
    return row ? { user: { id: row.id, name: row.name, email: row.email }, password: row.hash } : null;
  }

  async startSession(userId: string) {
    const token = randomBytes(32).toString("base64url");
    await this.db.query("DELETE FROM app.sessions WHERE expires_at <= now()");
    await this.db.query("INSERT INTO app.sessions (token, profile_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))", [hashToken(token), userId, SESSION_DAYS]);
    return token;
  }

  async sessionUser(token: string): Promise<User | null> {
    const [user] = await this.db.query<User>(
      "SELECT p.id, p.name, p.email FROM app.sessions s JOIN app.profiles p ON p.id = s.profile_id WHERE s.token = $1 AND s.expires_at > now()", [hashToken(token)]);
    return user ?? null;
  }

  async endSession(token: string) {
    await this.db.query("DELETE FROM app.sessions WHERE token = $1", [hashToken(token)]);
  }
}
