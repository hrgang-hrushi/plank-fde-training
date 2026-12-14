import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Row } from "@/lib/db";

/** Runs one statement. The entry point passes a read-only connection. */
export type RunQuery = (
  text: string,
  params?: readonly unknown[],
) => Promise<Row[]>;

export const MAX_ROWS = 100;
export const SAMPLE_ROWS = 5;

type ToolResult = {
  content: { type: "text"; text: string }[];
  isError?: boolean;
};

/** JSON that survives Postgres types: bigint as text, Date as ISO. */
function toJson(value: unknown): string {
  return JSON.stringify(
    value,
    (_key, v) => (typeof v === "bigint" ? v.toString() : v),
    2,
  );
}

function ok(value: unknown): ToolResult {
  return { content: [{ type: "text", text: toJson(value) }] };
}

/** An error the model can read and act on, instead of a protocol failure. */
function fail(error: unknown): ToolResult {
  const message = error instanceof Error ? error.message : String(error);
  return { content: [{ type: "text", text: message }], isError: true };
}

async function tableNames(run: RunQuery): Promise<string[]> {
  const rows = await run(
    `select table_name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE'
     order by table_name`,
  );
  return rows.map((row) => String(row.table_name));
}

async function columnsOf(run: RunQuery, table: string): Promise<Row[]> {
  return run(
    `select column_name as name, data_type as type,
            is_nullable = 'YES' as nullable, column_default as "default"
     from information_schema.columns
     where table_schema = 'public' and table_name = $1
     order by ordinal_position`,
    [table],
  );
}

const CONSTRAINT_TYPES: Record<string, string> = {
  p: "primary key",
  f: "foreign key",
  u: "unique",
  c: "check",
  x: "exclusion",
};

async function constraintsOf(run: RunQuery, table: string): Promise<Row[]> {
  const rows = await run(
    `select con.conname as name, con.contype as type,
            pg_get_constraintdef(con.oid) as definition
     from pg_constraint con
     join pg_class rel on rel.oid = con.conrelid
     join pg_namespace nsp on nsp.oid = rel.relnamespace
     where nsp.nspname = 'public' and rel.relname = $1
     order by con.conname`,
    [table],
  );
  return rows.map((row) => ({
    ...row,
    type: CONSTRAINT_TYPES[String(row.type)] ?? String(row.type),
  }));
}

/** Table names can't be query parameters, so only a real table is quoted in. */
async function knownTable(run: RunQuery, table: string): Promise<string> {
  if (!(await tableNames(run)).includes(table)) {
    throw new Error(
      `Unknown table "${table}". Read db://tables or call schema for the list.`,
    );
  }
  return `"${table}"`;
}

/**
 * An MCP server over WorkBot's database: query, schema and describe-table
 * tools, and a db://tables resource. Safety comes from the connection it is
 * given: the entry point (mcp/database.ts) opens it read-only.
 */
export function databaseServer(run: RunQuery): McpServer {
  const server = new McpServer({ name: "workbot-database", version: "1.0.0" });

  server.registerTool(
    "query",
    {
      title: "Run a read-only SQL query",
      description: `Runs one SQL statement on WorkBot's Postgres database and returns up to ${MAX_ROWS} rows as JSON. The connection is read-only: writes fail.`,
      inputSchema: { sql: z.string().min(1).describe("One SQL statement") },
      annotations: { readOnlyHint: true },
    },
    async ({ sql }) => {
      try {
        const rows = await run(sql);
        const shown = rows.slice(0, MAX_ROWS);
        return ok({
          rowCount: shown.length,
          truncated: rows.length > MAX_ROWS,
          rows: shown,
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    "schema",
    {
      title: "Database schema",
      description:
        "Returns every table with its columns (name, type, nullable, default) and constraints (primary key, foreign keys, unique, check).",
      annotations: { readOnlyHint: true },
    },
    async () => {
      try {
        const tables = await Promise.all(
          (await tableNames(run)).map(async (name) => ({
            name,
            columns: await columnsOf(run, name),
            constraints: await constraintsOf(run, name),
          })),
        );
        return ok({ tables });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerTool(
    "describe-table",
    {
      title: "Describe a table",
      description: `Returns one table's columns, its row count and ${SAMPLE_ROWS} sample rows.`,
      inputSchema: { table: z.string().min(1).describe("A table name") },
      annotations: { readOnlyHint: true },
    },
    async ({ table }) => {
      try {
        const quoted = await knownTable(run, table);
        const [count] = await run(`select count(*)::int as n from ${quoted}`);
        return ok({
          table,
          columns: await columnsOf(run, table),
          rowCount: count.n,
          sampleRows: await run(`select * from ${quoted} limit ${SAMPLE_ROWS}`),
        });
      } catch (error) {
        return fail(error);
      }
    },
  );

  server.registerResource(
    "tables",
    "db://tables",
    {
      title: "Tables",
      description: "The names of all tables in WorkBot's database.",
      mimeType: "application/json",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          mimeType: "application/json",
          text: toJson(await tableNames(run)),
        },
      ],
    }),
  );

  return server;
}
