import { expect, test } from "vitest";
import { find, indexKnowledge } from "./knowledge";
import { customerSections, knowledgeTools } from "./retrieval-tools";
import { runTool } from "./tools";

test("indexes the 52-document corpus and finds the refund approval clause", async () => {
  expect((await indexKnowledge()).documents).toBe(52);
  const hits = await find("refund approval limit", customerSections);
  expect(
    hits.some(
      (hit) => hit.path === "policies/refunds" && hit.text.includes("$200"),
    ),
  ).toBe(true);
});

test("customer tools do not disclose employee documents", async () => {
  const tools = knowledgeTools(customerSections);
  expect((await runTool(tools, "ls", {})).result).toEqual(["faq", "policies"]);
  expect(
    await runTool(tools, "cat", { path: "it/printer-offline" }),
  ).toMatchObject({ isError: true });
  expect(
    (await runTool(tools, "grep", { pattern: "asset tag" })).result,
  ).toEqual([]);
  expect(
    await runTool(tools, "cat", { path: "policies/refunds#1" }),
  ).toMatchObject({ isError: false, result: { heading: "Approval limit" } });
});
