import { expect, test, vi } from "vitest";
import { investigateTicket } from "./analyst";

test("records knowledge handoff before finishing the analyst report", async () => {
  const result = await investigateTicket(
    "Can a support agent approve a $250 refund alone?",
  );
  expect(result.report).toContain("$200");
  expect(
    result.log
      .filter((entry) => entry.kind === "done")
      .map((entry) => entry.agent),
  ).toEqual(["knowledge", "analyst"]);
  expect(result.dollars).toBe(0);
});

test("retries a failed browser and records the text fallback", async () => {
  const browse = vi.fn().mockRejectedValue(new Error("stalled"));
  const read = vi
    .fn()
    .mockResolvedValue({
      text: "Fixture fact",
      source: "https://supplier.example/",
    });
  const result = await investigateTicket("xyzzy", { web: { browse, read } });
  expect(browse).toHaveBeenCalledTimes(2);
  expect(read).toHaveBeenCalledOnce();
  expect(result.report).toContain("https://supplier.example/");
  expect(
    result.log
      .filter((entry) => entry.agent === "web" && entry.kind === "tool")
      .map((entry) => entry.name),
  ).toEqual(["browse_site", "browse_site", "read_url"]);
});

test("preserves findings if the analyst reaches its step limit", async () => {
  const result = await investigateTicket(
    "Can a support agent approve a $250 refund alone?",
    { limits: { steps: 1 } },
  );
  expect(result.report).toContain("stopped (steps)");
  expect(result.report).toContain("$200");
});
