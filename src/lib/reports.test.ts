import { expect, test } from "vitest";
import { investigate } from "./investigate";
import { latestReport, saveReport } from "./reports";
import { createRequest } from "./requests/store";

test("files the latest investigation on the originating ticket", async () => {
  const request = await createRequest({
    title: "Can Support approve a $250 refund?",
    team: "support",
  });
  if (!request.ok) throw new Error("Fixture request was rejected.");
  const id = request.request.id;
  const report = await investigate(request.request.title);
  expect(await saveReport(id, { ...report, report: "Old draft" })).toBe(true);
  expect(await saveReport(id, report)).toBe(true);
  const latest = await latestReport(id);
  expect(latest?.report).toContain("$200");
  expect(latest?.findings).toEqual(report.findings);
  expect(latest?.dollars).toBe(0);
});

test("does not file reports against a missing request", async () => {
  const id = crypto.randomUUID();
  expect(
    await saveReport(id, {
      report: "Nothing to file",
      findings: [],
      dollars: 0,
    }),
  ).toBe(false);
  expect(await latestReport(id)).toBeUndefined();
});
