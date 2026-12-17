import { expect, test, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { authorize } from "./workspace-access";
import { ticketTools } from "./ticket-integration";
import { runTool } from "./tools";
import { loadToken, revokeToken, saveToken } from "./integration-vault";

const member = crypto.randomUUID();
const viewer = { member, workspace: "warehouse", role: "viewer" } as const;
test.each(Array.from({ length: 20 }, (_, i) => i))(
  "permission rejects unauthorized draft %i",
  async (i) => {
    const call = vi.fn(async () => null);
    const tool = ticketTools(
      { call },
      i % 2 ? "warehouse" : "training",
      viewer,
    );
    const result = await runTool(tool, "draft_ticket_comment", {
      number: 100 + i,
      body: "Draft request " + i,
      key: crypto.randomUUID(),
      dryRun: i % 3 === 0,
    });
    expect(result.isError).toBe(true);
    expect(call).not.toHaveBeenCalled();
  },
);
test("an admin can rotate and revoke an encrypted credential", async () => {
  const actor = { ...viewer, role: "admin" as const };
  const first = { id: "first", secret: randomBytes(32) },
    second = { id: "second", secret: randomBytes(32) };
  await saveToken(actor, first, "fixture-token");
  expect(await loadToken(actor, new Map([[first.id, first.secret]]))).toBe(
    "fixture-token",
  );
  await saveToken(actor, second, "rotated-token");
  await expect(
    loadToken(actor, new Map([[first.id, first.secret]])),
  ).rejects.toThrow("unavailable");
  expect(
    await loadToken(
      { ...actor, member: crypto.randomUUID() },
      new Map([[second.id, second.secret]]),
    ),
  ).toBeNull();
  await revokeToken(actor);
  expect(await loadToken(actor, new Map())).toBeNull();
  expect(() => authorize(viewer, "training", "read")).toThrow("denied");
});
