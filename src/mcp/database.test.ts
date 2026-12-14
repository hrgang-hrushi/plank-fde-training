import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { openDatabase, query } from "@/lib/db";
import { createRequest, resetRequests } from "@/lib/requests/store";
import { databaseServer } from "./database";

type ToolResult = {
  isError?: boolean;
  content: { type: string; text: string }[];
};

async function connect(
  run: Parameters<typeof databaseServer>[0],
): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair();
  await databaseServer(run).connect(serverSide);
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(clientSide);
  return client;
}

async function call(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ isError: boolean; text: string }> {
  const result = (await client.callTool({
    name,
    arguments: args,
  })) as ToolResult;
  return { isError: Boolean(result.isError), text: result.content[0].text };
}

describe("the database MCP server", () => {
  let client: Client;

  beforeAll(async () => {
    await resetRequests();
    await createRequest({ title: "Order laptops", team: "operations" });
    await createRequest({ title: "Fix the VPN", team: "engineering" });
    client = await connect(query);
  });

  afterAll(async () => {
    await client.close();
  });

  test("lists its 3 tools", async () => {
    const { tools } = await client.listTools();

    expect(tools.map((tool) => tool.name).sort()).toEqual([
      "describe-table",
      "query",
      "schema",
    ]);
  });

  test("query runs SQL and returns rows", async () => {
    const result = await call(client, "query", {
      sql: "select team, count(*)::int as requests from requests group by team order by team",
    });

    expect(result.isError).toBe(false);
    expect(JSON.parse(result.text)).toEqual({
      rowCount: 2,
      truncated: false,
      rows: [
        { team: "engineering", requests: 1 },
        { team: "operations", requests: 1 },
      ],
    });
  });

  test("query returns at most 100 rows and says so", async () => {
    const result = await call(client, "query", {
      sql: "select n from generate_series(1, 150) as n",
    });

    const body = JSON.parse(result.text);
    expect(body.rows).toHaveLength(100);
    expect(body.rowCount).toBe(100);
    expect(body.truncated).toBe(true);
  });

  test("query reports a SQL error as a tool error, so the model can retry", async () => {
    const result = await call(client, "query", {
      sql: "select nope from requests",
    });

    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/nope/);
  });

  test("schema returns tables, columns and constraints", async () => {
    const result = await call(client, "schema");

    const { tables } = JSON.parse(result.text);
    const requests = tables.find(
      (table: { name: string }) => table.name === "requests",
    );
    expect(requests.columns.map((c: { name: string }) => c.name)).toEqual(
      expect.arrayContaining(["id", "title", "team", "status", "created_at"]),
    );
    expect(requests.constraints).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: "primary key" }),
        expect.objectContaining({ type: "check" }),
      ]),
    );
  });

  test("describe-table returns columns, the row count and up to 5 sample rows", async () => {
    const result = await call(client, "describe-table", { table: "requests" });

    const body = JSON.parse(result.text);
    expect(body.table).toBe("requests");
    expect(body.rowCount).toBe(2);
    expect(body.sampleRows).toHaveLength(2);
    expect(body.columns.length).toBeGreaterThan(5);
  });

  test("describe-table refuses a name that is not a table, without running it", async () => {
    const result = await call(client, "describe-table", {
      table: 'requests"; drop table requests; --',
    });

    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/Unknown table/);
    const count = await call(client, "query", {
      sql: "select count(*)::int as n from requests",
    });
    expect(JSON.parse(count.text).rows).toEqual([{ n: 2 }]);
  });

  test("the db://tables resource lists the tables", async () => {
    const { contents } = await client.readResource({ uri: "db://tables" });

    const [resource] = contents;
    expect("text" in resource && JSON.parse(resource.text)).toContain(
      "requests",
    );
  });
});

describe("over a read-only connection", () => {
  test("a write is rejected by Postgres and comes back as a tool error", async () => {
    const database = await openDatabase("memory://", { readOnly: true });
    const client = await connect((text, params) =>
      database.query(text, params),
    );

    const result = await call(client, "query", {
      sql: "create table sneaky (id int)",
    });

    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/read-only/);
    await client.close();
    await database.close();
  });

  test("a SET in one call does not unlock writes in the next", async () => {
    const database = await openDatabase("memory://", {
      readOnly: true,
      maxRows: 101,
    });
    const client = await connect((text, params) =>
      database.query(text, params),
    );

    await call(client, "query", {
      sql: "set default_transaction_read_only = off",
    });
    const result = await call(client, "query", {
      sql: "create table sneaky (id int)",
    });

    expect(result.isError).toBe(true);
    expect(result.text).toMatch(/read-only/);
    await client.close();
    await database.close();
  });
});
