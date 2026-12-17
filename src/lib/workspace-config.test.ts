import { expect, test } from "vitest";
import {
  compileWorkspaces,
  parseRule,
  routeTicket,
  workspaceOf,
} from "./workspace-config";
test.each([
  "",
  "allow all",
  'when title contains "x" then role admin',
  'when title contains "" then team finance',
  'when title contains " " then team finance',
  "when title contains x then team finance",
  'when team contains "x" then team support',
  'when title equals "x" then team support',
  'when title contains "x" then team people',
  'when title contains "x" then team finance and team support',
])("rejects an unsupported rule %s", (value) =>
  expect(() => parseRule(value)).toThrow(),
);
test.each([
  ["INVOICE", "finance"],
  ["Invoice refund", "finance"],
  ["Refund", "support"],
  ["Reimbursement", "operations"],
  ["Hardware", "operations"],
  ["Payment", "operations"],
  ["Delivery", "operations"],
  ["Return", "operations"],
  ["Inventory", "operations"],
  ["invoices", "finance"],
])("routes %s using ordered rules", (title, team) =>
  expect(routeTicket("training", title)).toBe(team),
);
test("document-only second tenant has distinct behavior", () => {
  expect(routeTicket("warehouse", "Supplier delivery")).toBe("finance");
  expect(workspaceOf("warehouse").cacheSeconds).toBe(60);
  expect(() =>
    compileWorkspaces([{ id: "x", cacheSeconds: 0, rules: [] }]),
  ).toThrow();
});
