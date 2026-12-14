import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { checkDatabase, openDatabase, query } from "./db";

describe("query (the app's database, in memory under test)", () => {
  test("runs a statement with $n parameters and returns rows as objects", async () => {
    const rows = await query<{ sum: number; word: string }>(
      "select $1::int + $2::int as sum, $3::text as word",
      [2, 3, "hello"],
    );

    expect(rows).toEqual([{ sum: 5, word: "hello" }]);
  });

  test("has created the schema at startup", async () => {
    const rows = await query<{ table_name: string }>(
      "select table_name from information_schema.tables where table_schema = 'public'",
    );

    expect(rows.map((row) => row.table_name)).toContain("requests");
  });

  test("checkDatabase reports a reachable database", async () => {
    expect(await checkDatabase()).toBe(true);
  });
});

describe("openDatabase", () => {
  let dir: string | undefined;

  afterEach(async () => {
    if (dir) await rm(dir, { recursive: true, force: true });
    dir = undefined;
  });

  test("keeps data in a directory across a restart, rerunning the schema", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "workbot-pg-"));
    const first = await openDatabase(dir);
    await first.query(
      "insert into requests (id, title, team, priority) values ($1, $2, $3, $4)",
      [
        "00000000-0000-4000-8000-000000000001",
        "Survives a restart",
        "support",
        "low",
      ],
    );
    await first.close();

    const second = await openDatabase(dir);
    const rows = await second.query<{ title: string }>(
      "select title from requests",
    );
    await second.close();

    expect(rows).toEqual([{ title: "Survives a restart" }]);
  });

  test("creates the data directory, parents included, on first use", async () => {
    dir = await mkdtemp(path.join(tmpdir(), "workbot-pg-"));
    const database = await openDatabase(path.join(dir, ".data", "pg"));

    expect(await database.query("select 1 as ok")).toEqual([{ ok: 1 }]);
    await database.close();
  });

  test("rejects a write when opened read-only", async () => {
    const database = await openDatabase("memory://", { readOnly: true });

    await expect(
      database.query("create table not_allowed (id int)"),
    ).rejects.toThrow(/read-only/);
    await database.close();
  });

  test("caps rows at maxRows when opened read-only", async () => {
    const database = await openDatabase("memory://", {
      readOnly: true,
      maxRows: 10,
    });

    const rows = await database.query(
      "select n from generate_series(1, 1000) as n",
    );

    expect(rows).toHaveLength(10);
    await database.close();
  });

  test("refuses an unknown URL scheme", async () => {
    await expect(openDatabase("mysql://localhost/workbot")).rejects.toThrow(
      /postgres/,
    );
  });
});
