import { expect, test } from "vitest";
import { graph } from "./langgraph";
import { research } from "./researcher";
test("checkpoints the finding before an interrupted write", async () => {
  let fail = true;
  const app = graph(() => {
    if (fail) throw Error("interrupted");
  });
  const config = { configurable: { thread_id: "test" } };
  await expect(
    app.invoke({ value: "refund approval" }, config),
  ).rejects.toThrow("interrupted");
  expect((await app.getState(config)).values.finding).toContain("$200");
  fail = false;
  expect((await app.invoke(null, config)).value).toContain("policies/refunds");
});
test.each(["openai", "claude", "langgraph"] as const)(
  "%s uses a scoped source",
  async (name) => {
    await expect(research(name, "write a poem")).rejects.toThrow("Outside");
    expect((await research(name, "refund approval")).report).toContain("$200");
  },
);
