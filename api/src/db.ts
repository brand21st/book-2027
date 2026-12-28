import { mkdirSync } from "node:fs";
import type { PGlite, Transaction } from "@electric-sql/pglite";
import pg from "pg";
import { migrationFiles } from "./migrate.js";

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs work in one transaction, and undoes all of it if work throws. */
  tx<T>(work: (db: Db) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
export interface LocalDb extends Db { clone(): Promise<LocalDb> }

const NO_CLOSE = async () => {};

/** Gives up on a query after timeout milliseconds, so a silent database can't leave guests waiting. */
export function openPg(url: string, timeout = 10_000): Db {
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname);
  const pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000, query_timeout: timeout, ssl: !local });
  // Without a listener, losing an idle connection would stop the whole API.
  pool.on("error", (error) => console.error("Lost an idle database connection:", error.message));

  const on = (client: pg.Pool | pg.PoolClient): Db["query"] => async <T>(sql: string, params?: unknown[]) =>
    (await client.query(sql, params)).rows as T[];
  return {
    query: on(pool),
    async tx(work) {
      const client = await pool.connect();
      let broken: Error | undefined;
      // While it's checked out, the pool doesn't listen for this connection failing. Unheard, that would stop the API.
      const lost = (error: Error) => { broken = error; };
      client.on("error", lost);
      try {
        const db: Db = { query: on(client), tx: (inner) => inner(db), close: NO_CLOSE };
        await client.query("BEGIN");
        const result = await work(db);
        await client.query("COMMIT");
        return result;
      } catch (error) {
        // A lost connection is thrown away, which undoes the transaction by itself.
        if (isUnreachable(error)) broken ??= error as Error;
        else await client.query("ROLLBACK").catch(lost);
        throw error;
      } finally {
        client.off("error", lost);
        client.release(broken);
      }
    },
    close: () => pool.end(),
  };
}

function wrap(lite: PGlite): LocalDb {
  const on = (client: PGlite | Transaction): Db["query"] => async <T>(sql: string, params?: unknown[]) =>
    (await client.query<T>(sql, params)).rows;
  return {
    query: on(lite),
    tx: (work) => lite.transaction((t) => {
      const db: Db = { query: on(t), tx: (inner) => inner(db), close: NO_CLOSE };
      return work(db);
    }),
    clone: async () => wrap(await lite.clone() as PGlite),
    close: () => lite.close(),
  };
}

/** Postgres inside this process, for tests and for working before Supabase is linked. In memory without a folder. */
export async function openLocal(folder?: string): Promise<LocalDb> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { btree_gist } = await import("@electric-sql/pglite/contrib/btree_gist");
  if (folder) mkdirSync(folder, { recursive: true });
  const lite = await PGlite.create({ dataDir: folder, extensions: { btree_gist } });
  await lite.exec("CREATE TABLE IF NOT EXISTS public.local_migrations (name text PRIMARY KEY)");
  const done = new Set((await lite.query<{ name: string }>("SELECT name FROM public.local_migrations")).rows.map((r) => r.name));
  for (const { name, sql } of await migrationFiles()) {
    if (done.has(name)) continue;
    await lite.transaction(async (t) => {
      await t.exec(sql);
      await t.query("INSERT INTO public.local_migrations (name) VALUES ($1)", [name]);
    });
  }
  return wrap(lite);
}

const codeOf = (error: unknown) => String((error as { code?: unknown } | null)?.code ?? "");

/** True when the database refused a booking because some of its nights are taken. */
export const isOverlap = (error: unknown) =>
  codeOf(error) === "23P01" && (error as { constraint?: string }).constraint === "no_double_booking";

/** True when Postgres stopped this statement so that two waiting on each other could go on. Safe to try again. */
export const isDeadlock = (error: unknown) => codeOf(error) === "40P01";

const LOST = new Set(["ECONNREFUSED", "ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "EHOSTUNREACH", "ENETUNREACH", "EPIPE", "57P01", "57P02", "57P03"]);
/** True when the database couldn't be reached, as opposed to a mistake in a query. */
export const isUnreachable = (error: unknown) =>
  LOST.has(codeOf(error)) || codeOf(error).startsWith("08")
  || (error instanceof Error && /^(Connection terminated|timeout exceeded when trying to connect|Query read timeout|Client has encountered a connection error)/.test(error.message));
