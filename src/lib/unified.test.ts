import { expect, test } from "vitest";
import { cachedRecords, mapGithub, syncRecord } from "./unified";
test("source revision makes webhook, pull and reconciliation safe to repeat", async () => {
  const newest = mapGithub({
    number: 1,
    title: "Customer asked about invoice",
    state: "open",
    updated_at: "2026-12-10T00:00:00Z",
  });
  expect(await syncRecord("training", "github", newest, "reconcile")).toBe(
    true,
  );
  expect(await syncRecord("training", "github", newest, "pull")).toBe(false);
  expect(
    await syncRecord(
      "training",
      "github",
      { ...newest, title: "Older", revision: "2026-12-09T00:00:00Z" },
      "webhook",
    ),
  ).toBe(false);
  const [row] = await cachedRecords("training", "ticket", 60);
  expect(row.data).toMatchObject({ title: newest.title, team: "finance" });
  expect(row.data).not.toHaveProperty("raw");
  expect(await cachedRecords("other", "ticket", 60)).toEqual([]);
});
