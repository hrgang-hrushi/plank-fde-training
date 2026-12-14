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
  /** Postgres itself rejects every write. Skips the schema. */
  readOnly?: boolean;
};

/** Where PGlite keeps the database when no DATABASE_URL is set. */
export const LOCAL_DATA_DIR = path.join(process.cwd(), ".data", "pg");

const MEMORY_URL = "memory://";
const POSTGRES_URL = /^postgres(ql)?:\/\//;
// One connection per serverless function; a few for a long-lived dev server.
const MAX_CONNECTIONS = config.isVercel ? 1 : 5;

async function openPostgres(
  url: string,
  { readOnly = false }: OpenOptions,
): Promise<Database> {
  const { default: postgres } = await import("postgres");
  const sql = postgres(url, {
    max: MAX_CONNECTIONS,
    // Transaction-mode poolers (such as Neon's) don't keep prepared statements.
    prepare: false,
    // "relation already exists, skipping" from the idempotent schema.
    onnotice: () => {},
    connection: readOnly ? { default_transaction_read_only: true } : {},
  });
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
  { readOnly = false }: OpenOptions,
): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const db = await PGlite.create(dataDir);
  if (readOnly) await db.exec("set default_transaction_read_only = on");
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
 * read-only, runs the schema first.
 */
export async function openDatabase(
  url: string,
  options: OpenOptions = {},
): Promise<Database> {
  let database: Database;
  if (POSTGRES_URL.test(url)) {
    database = await openPostgres(url, options);
  } else if (url === MEMORY_URL || !url.includes("://")) {
    database = await openPglite(url, options);
  } else {
    throw new Error(
      "DATABASE_URL must be a postgres:// URL, memory://, or a directory.",
    );
  }
  if (!options.readOnly) {
    for (const statement of SCHEMA) await database.query(statement);
  }
  return database;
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
