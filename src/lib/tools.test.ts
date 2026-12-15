import { expect, test } from "vitest";
import { z } from "zod";
import { functionSchema, runTool, tool } from "./tools";

test("validates tool input and returns failures to the model", async () => {
  let called = false;
  const tools = [
    tool(
      "double",
      "Double a number",
      z.object({ number: z.number() }),
      ({ number }) => {
        called = true;
        return number * 2;
      },
    ),
  ];
  expect((await runTool(tools, "double", { number: 4 })).result).toBe(8);
  called = false;
  expect((await runTool(tools, "double", { number: "4" })).isError).toBe(true);
  expect(called).toBe(false);
  expect((await runTool(tools, "missing", {})).isError).toBe(true);
});

test("emits a strict function schema without unsupported validation keywords", () => {
  expect(functionSchema(z.object({ url: z.url() }))).toEqual({
    type: "object",
    properties: { url: { type: "string" } },
    required: ["url"],
    additionalProperties: false,
  });
});
