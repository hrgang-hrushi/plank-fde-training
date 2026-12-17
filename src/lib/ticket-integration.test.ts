import { expect, test, vi } from "vitest";
import { ticketTools } from "./ticket-integration";
import { runTool } from "./tools";
const actor = {
  member: crypto.randomUUID(),
  workspace: "training",
  role: "agent" as const,
};
test("scope and data shape are enforced before issuing a ticket result", async () => {
  const source = {
    call: vi.fn(async () => ({
      title: "Demo",
      state: "open",
      updated_at: "2026-01-01T00:00:00Z",
      unknown: "private",
    })),
  };
  const result = await runTool(
    ticketTools(source, "training", actor),
    "ticket_status",
    {
      number: 7,
      repo: "other",
    },
  );
  expect(source.call).toHaveBeenCalledWith(
    "issue_read",
    expect.objectContaining({ repo: "plank-fde-training", issue_number: 7 }),
  );
  expect(result.result).toEqual({
    number: 7,
    title: "Demo",
    state: "open",
    updatedAt: "2026-01-01T00:00:00Z",
  });
});
test("preview does not use the draft key and saved drafts are repeat-safe", async () => {
  const tools = ticketTools({ call: async () => null }, "training", actor);
  const draft = {
    number: 7,
    key: crypto.randomUUID(),
    body: "Review complete",
  };
  const run = (body: unknown) => runTool(tools, "draft_ticket_comment", body);
  expect((await run(draft)).result).toMatchObject({ saved: false });
  for (let i = 0; i < 2; i++)
    expect((await run({ ...draft, dryRun: false })).result).toMatchObject({
      saved: true,
    });
  expect(
    (await run({ ...draft, body: "Different", dryRun: false })).isError,
  ).toBe(true);
});
