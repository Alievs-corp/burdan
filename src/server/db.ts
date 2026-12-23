import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { Pool, type PoolClient } from "pg";
import { bootstrapAdmin, seedOnce } from "./seed";
import { MIGRATIONS } from "./schema";

export interface Sql {
  /** `text` never contains visitor input: that goes into `params` ($1, $2, …) */
  query<R = Record<string, unknown>>(text: string, params?: unknown[]): Promise<R[]>;
  /** several statements without parameters */
  exec(text: string): Promise<void>;
}
export interface Database extends Sql {
  /** All or nothing. Inside `fn` use only the `q` it gets: PGlite has one connection, anything else waits forever. */
  tx<T>(fn: (q: Sql) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function postgres(url: string): Database {
  const pool = new Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30_000, statement_timeout: 20_000 });
  // an idle connection lost to a database restart must not stop the whole site
  pool.on("error", (e) => console.error("[db] idle connection:", e.message));
  const on = (c: Pool | PoolClient): Sql => ({
    query: async <R>(text: string, params: unknown[] = []) => (await c.query(text, params)).rows as R[],
    exec: async (text) => void (await c.query(text)),
  });
  return {
    ...on(pool),
    async tx(fn) {
      const c = await pool.connect();
      let broken: Error | undefined;
      try {
        await c.query("begin");
        const result = await fn(on(c));
        await c.query("commit");
        return result;
      } catch (e) {
        await c.query("rollback").catch((x: Error) => (broken = x));
        throw e;
      } finally {
        c.release(broken);
      }
    },
    close: () => pool.end(),
  };
}

/** Postgres inside this process, for development and tests. A dev dependency, so the bundler must leave it alone. */
async function lite(dir: string | undefined): Promise<Database> {
  const { PGlite } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ "@electric-sql/pglite").catch(() => {
    throw new Error("The package @electric-sql/pglite is not installed. Set DATABASE_URL to a Postgres database.");
  });
  if (dir) await mkdir(dir, { recursive: true });
  const db = await PGlite.create(dir);
  const on = (c: Pick<typeof db, "query" | "exec">): Sql => ({
    query: async <R>(text: string, params: unknown[] = []) => (await c.query<R>(text, params)).rows,
    exec: async (text) => void (await c.exec(text)),
  });
  return { ...on(db), tx: (fn) => db.transaction((t) => fn(on(t as unknown as typeof db))) as never, close: () => db.close() };
}

function open(): Database | Promise<Database> {
  const { DATABASE_URL, PGLITE_DIR, NODE_ENV } = process.env;
  if (DATABASE_URL) return postgres(DATABASE_URL);
  if (NODE_ENV === "production" && !PGLITE_DIR) throw new Error("DATABASE_URL is not set: the site needs a Postgres database.");
  return lite(PGLITE_DIR || (NODE_ENV === "test" ? undefined : path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "pglite")));
}

async function start(): Promise<Database> {
  const db = await open();
  try {
    await db.tx(async (q) => {
      // two instances starting together: the second waits here and then finds everything done
      await q.query("select pg_advisory_xact_lock(727270)");
      await q.exec("create table if not exists migrations (id integer primary key, applied_at timestamptz not null default now())");
      const done = new Set((await q.query<{ id: number }>("select id from migrations")).map((r) => r.id));
      for (const [i, sql] of MIGRATIONS.entries()) {
        if (done.has(i + 1)) continue;
        await q.exec(sql);
        await q.query("insert into migrations (id) values ($1)", [i + 1]);
      }
      // tells this database from others: the folder with uploads has the same mark (files.ts)
      await q.query("insert into meta (key, value) values ('install', $1) on conflict do nothing", [randomUUID()]);
      await seedOnce(q);
      await bootstrapAdmin(q);
    });
  } catch (e) {
    await db.close().catch(() => {});
    throw e;
  }
  return db;
}

// one per process: route bundles and hot reloads each load this file again
const shared = globalThis as unknown as { burdanDb?: Promise<Database> };

/** Connects, migrates and seeds on first use, never on import. A failed start is tried again on the next call. */
export function db(): Promise<Database> {
  if (!shared.burdanDb) {
    const mine = start();
    shared.burdanDb = mine;
    mine.catch(() => {
      if (shared.burdanDb === mine) shared.burdanDb = undefined;
    });
  }
  return shared.burdanDb;
}
export async function closeDb() {
  const open = shared.burdanDb;
  shared.burdanDb = undefined;
  await (await open)?.close();
}

/** A transaction that changes something visitors see: the copies in memory become old when it commits. */
export async function write<T>(fn: (q: Sql) => Promise<T>): Promise<T> {
  return (await db()).tx(async (q) => {
    const result = await fn(q);
    // last, so that this one shared row is locked only for a moment
    await q.query("update revision set n = n + 1");
    return result;
  });
}
