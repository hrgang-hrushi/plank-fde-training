import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import {
  getPolicy,
  listPolicies,
  loadPolicies,
  parsePolicy,
} from "@/lib/policies";
import { TEAMS } from "@/lib/requests/schema";

const VALID = `---
title: Expenses
summary: How to claim back money you spent for work.
team: finance
updated: 2026-11-02
---

# Expenses

Submit receipts within **30 days**.
`;

// Every published policy. A published policy has a URL people link to, so
// losing one must fail here. Add a new policy's slug when you add its file.
const PUBLISHED = [
  "data-handling",
  "equipment",
  "expenses",
  "parental-leave",
  "purchasing",
  "refunds",
  "remote-work",
  "security",
  "time-off",
  "travel",
];

describe("the policy files in content/policies", () => {
  test("are all valid, and are exactly the published ones", async () => {
    const policies = await loadPolicies();

    expect(policies.map((policy) => policy.slug).sort()).toEqual(PUBLISHED);
    for (const policy of policies) {
      expect(TEAMS).toContain(policy.team);
      expect(policy.body.trim()).not.toBe("");
    }
  });

  test("have unique slugs", async () => {
    const slugs = (await loadPolicies()).map((policy) => policy.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("parsePolicy", () => {
  test("reads front matter and body, keeping the date as YYYY-MM-DD", () => {
    const policy = parsePolicy("expenses", VALID);

    expect(policy).toMatchObject({
      slug: "expenses",
      title: "Expenses",
      summary: "How to claim back money you spent for work.",
      team: "finance",
      updated: "2026-11-02",
    });
    expect(policy.body).toContain("Submit receipts within **30 days**.");
  });

  test("returns a frozen policy", () => {
    expect(Object.isFrozen(parsePolicy("expenses", VALID))).toBe(true);
  });

  test.each([
    ["a missing title", VALID.replace("title: Expenses\n", "")],
    ["an unknown team", VALID.replace("team: finance", "team: marketing")],
    ["a malformed date", VALID.replace("2026-11-02", "2 Nov 2026")],
    ["an impossible date", VALID.replace("2026-11-02", "'2026-02-30'")],
    ["an impossible unquoted date", VALID.replace("2026-11-02", "2026-02-30")],
    ["an empty summary", VALID.replace(/summary: .*/, 'summary: ""')],
  ])("throws, naming the file, on %s", (_label, raw) => {
    expect(() => parsePolicy("expenses", raw)).toThrow(/expenses/);
  });

  test("throws on a slug that is not lowercase-kebab-case", () => {
    expect(() => parsePolicy("Bad Slug", VALID)).toThrow(/Bad Slug/);
  });
});

describe("loadPolicies", () => {
  let dir: string;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "policies-"));
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  test("loads only .md policy files, skipping CLAUDE.md, sorted by title", async () => {
    await writeFile(
      path.join(dir, "travel.md"),
      VALID.replace(/Expenses/g, "Travel"),
    );
    await writeFile(path.join(dir, "expenses.md"), VALID);
    await writeFile(path.join(dir, "notes.txt"), "not a policy");
    await writeFile(
      path.join(dir, "CLAUDE.md"),
      "# Instructions, not a policy",
    );

    const policies = await loadPolicies(dir);

    expect(policies.map((policy) => policy.slug)).toEqual([
      "expenses",
      "travel",
    ]);
    expect(Object.isFrozen(policies)).toBe(true);
  });

  test("fails loudly when any file is invalid", async () => {
    await writeFile(path.join(dir, "expenses.md"), VALID);
    await writeFile(path.join(dir, "broken.md"), "---\ntitle: Broken\n---\n");

    await expect(loadPolicies(dir)).rejects.toThrow(/broken/);
  });
});

describe("listPolicies and getPolicy", () => {
  test("list every policy and find one by slug", async () => {
    const policies = await listPolicies();
    const first = policies[0];

    expect(policies).toEqual(await loadPolicies());
    expect(await getPolicy(first.slug)).toEqual(first);
  });

  test("getPolicy returns null for an unknown slug", async () => {
    expect(await getPolicy("no-such-policy")).toBeNull();
  });
});
