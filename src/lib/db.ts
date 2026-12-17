import { mkdir } from "node:fs/promises";
import path from "node:path";
import { config } from "@/lib/config";
import { SCHEMA } from "@/lib/schema";

export type Row = Record<string, unknown>;

/** One open database: a Postgres server, or embedded PGlite. */
export interface Database {
  /** Runs one statement with $1 to $n parameters; returns rows as objects. */
  query<T extends Row = Row>(
    text: string,
    params?: readonly unknown[],
  ): Promise<T[]>;
  close(): Promise<void>;
}

export type OpenOptions = {
  /**
   * Postgres itself rejects every write: each query runs alone in a READ
   * ONLY transaction, so a SET in one query cannot unlock the next. Skips
   * the schema.
   */
  readOnly?: boolean;
  /**
   * Read-only only: return at most this many rows. On Postgres a cursor
   * fetches no more; PGlite (tests) reads the result, then cuts it.
   */
  maxRows?: number;
};

const DEFAULT_READ_ONLY_MAX_ROWS = 1_000;

/** Where PGlite keeps the database when no DATABASE_URL is set. */
export const LOCAL_DATA_DIR = path.join(process.cwd(), ".data", "pg");

const MEMORY_URL = "memory://";
// Any fixed number: the advisory lock that serializes first-run schema setup.
const SCHEMA_LOCK_ID = 7_340_501;
const POSTGRES_URL = /^postgres(ql)?:\/\//;
// Read-only connections serve a model's ad-hoc SQL: stop runaway queries.
const READ_ONLY_STATEMENT_TIMEOUT_MS = 10_000;
// One connection per serverless function; a few for a long-lived dev server.
const MAX_CONNECTIONS = config.isVercel ? 1 : 5;

async function openPostgres(
  url: string,
  { readOnly = false, maxRows }: OpenOptions,
): Promise<Database> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    max: MAX_CONNECTIONS,
    // Transaction-mode poolers (such as Neon's) don't keep prepared statements.
    prepare: false,
    // "relation already exists, skipping" from the idempotent schema.
    onnotice: () => {},
  });
  if (!readOnly) {
    // Concurrent starts (several serverless functions on a fresh database)
    // would race on CREATE TABLE IF NOT EXISTS. The transaction-scoped lock
    // makes them take turns; each later one finds the schema in place.
    await sql.begin(async (tx) => {
      // A serverless function can be frozen between schema statements. Release
      // its transaction lock instead of blocking every new instance forever.
      await tx.unsafe("set local idle_in_transaction_session_timeout = '15s'");
      await tx.unsafe("set local lock_timeout = '10s'");
      await tx.unsafe("select pg_advisory_xact_lock($1)", [SCHEMA_LOCK_ID]);
      for (const statement of SCHEMA) await tx.unsafe(statement);
    });
  }
  if (readOnly) {
    const limit = maxRows ?? DEFAULT_READ_ONLY_MAX_ROWS;
    return {
      async query<T extends Row>(
        text: string,
        params: readonly unknown[] = [],
      ) {
        // A connection of its own for the whole exchange. Everything runs
        // inside one transaction, so it also holds on a transaction-mode
        // pooler (such as Neon's), which may switch backends between them.
        const connection = await sql.reserve();
        try {
          await connection.unsafe("begin read only");
          await connection.unsafe(
            `set local statement_timeout = ${READ_ONLY_STATEMENT_TIMEOUT_MS}`,
          );
          await connection.unsafe("savepoint query");
          try {
            // A cursor fetches only the first `limit` rows from the server,
            // and its extended protocol allows a single statement.
            const cursor = connection
              .unsafe(text, params as never[])
              .cursor(limit);
            for await (const batch of cursor) {
              return [...batch] as unknown as T[];
            }
            return [];
          } finally {
            // Undo what the statement left behind while this backend is
            // still ours: rolling back reverts any SET, and advisory locks,
            // which outlive a rollback, are released explicitly.
            await connection.unsafe("rollback to savepoint query");
            await connection.unsafe("select pg_advisory_unlock_all()");
          }
        } finally {
          await connection.unsafe("rollback");
          connection.release();
        }
      },
      close: () => sql.end({ timeout: 5 }),
    };
  }
  return {
    async query<T extends Row>(text: string, params: readonly unknown[] = []) {
      const rows = await sql.unsafe(text, params as never[]);
      return [...rows] as unknown as T[];
    },
    close: () => sql.end({ timeout: 5 }),
  };
}

async function openPglite(
  dataDir: string,
  { readOnly = false, maxRows }: OpenOptions,
): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  // PGlite creates the data directory but not its parents (e.g. `.data/`).
  if (dataDir !== MEMORY_URL) await mkdir(dataDir, { recursive: true });
  const db = await PGlite.create(dataDir);
  if (readOnly) {
    const limit = maxRows ?? DEFAULT_READ_ONLY_MAX_ROWS;
    return {
      async query<T extends Row>(
        text: string,
        params: readonly unknown[] = [],
      ) {
        return db.transaction(async (tx) => {
          await tx.query("set transaction read only");
          const result = await tx.query<T>(text, [...params]);
          return result.rows.slice(0, limit);
        });
      },
      close: () => db.close(),
    };
  }
  // One connection, so no race: run the schema as is.
  for (const statement of SCHEMA) await db.query(statement);
  return {
    async query<T extends Row>(text: string, params: readonly unknown[] = []) {
      const result = await db.query<T>(text, [...params]);
      return result.rows;
    },
    close: () => db.close(),
  };
}

/**
 * Opens a database. A postgres:// URL uses postgres.js; `memory://` or a
 * directory path uses embedded PGlite, which runs the same SQL. Unless
 * read-only, runs the schema first (src/lib/schema.ts).
 */
export async function openDatabase(
  url: string,
  options: OpenOptions = {},
): Promise<Database> {
  if (POSTGRES_URL.test(url)) return openPostgres(url, options);
  if (url === MEMORY_URL || !url.includes("://")) {
    return openPglite(url, options);
  }
  throw new Error(
    "DATABASE_URL must be a postgres:// URL, memory://, or a directory.",
  );
}

function appDatabaseUrl(): string {
  if (config.databaseUrl) return config.databaseUrl;
  // Each serverless function would get its own throwaway copy.
  if (config.isVercel) {
    throw new Error("DATABASE_URL is not set. Add Postgres to the project.");
  }
  return LOCAL_DATA_DIR;
}

// On globalThis so dev-server hot reloads reuse one connection pool.
const globalDb = globalThis as typeof globalThis & {
  __workbotDatabase?: Promise<Database>;
};

function appDatabase(): Promise<Database> {
  globalDb.__workbotDatabase ??= Promise.resolve()
    .then(() => openDatabase(appDatabaseUrl()))
    .catch((error: unknown) => {
      // Forget the failure, so the next call tries again.
      globalDb.__workbotDatabase = undefined;
      throw error;
    });
  return globalDb.__workbotDatabase;
}

/** Runs one statement on the app's database. */
export async function query<T extends Row = Row>(
  text: string,
  params: readonly unknown[] = [],
): Promise<T[]> {
  return (await appDatabase()).query<T>(text, params);
}

/** Whether the app's database answers `select 1`. Logs why when it doesn't. */
export async function checkDatabase(): Promise<boolean> {
  try {
    await query("select 1");
    return true;
  } catch (error) {
    console.error("[db] health check failed:", error);
    return false;
  }
}

/** Close the process-local connection for one-shot command-line jobs. */
export async function closeAppDatabase(): Promise<void> {
  const database = globalDb.__workbotDatabase;
  globalDb.__workbotDatabase = undefined;
  if (database) await (await database).close();
}
