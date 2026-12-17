import { authorize, type Principal } from "./workspace-access";
import { z } from "zod";
import { tool } from "./tools";
import { query } from "./db";

const repo = { owner: "hrgang-hrushi", repo: "plank-fde-training" };
const issue = z.number().int().positive();
const digest = (value: string) => value.replace(/\s+/g, " ").trim();
export type TicketSource = {
  call(name: string, input: Record<string, unknown>): Promise<unknown>;
};

export function ticketTools(
  source: TicketSource,
  workspace: string,
  actor: Principal,
) {
  z.string()
    .regex(/^[a-z][a-z0-9-]{0,63}$/)
    .parse(workspace);
  return [
    tool(
      "ticket_status",
      "Read one issue in the training repository.",
      z.object({ number: issue }),
      async ({ number }) => {
        authorize(actor, workspace, "read");
        const raw = await source.call("issue_read", {
          ...repo,
          method: "get",
          issue_number: number,
        });
        const { title, state, updated_at } = z
          .object({
            title: z.string(),
            state: z.enum(["open", "closed"]),
            updated_at: z.iso.datetime(),
          })
          .parse(raw);
        return { number, title, state, updatedAt: updated_at };
      },
    ),
    tool(
      "recent_tickets",
      "Read up to ten recently updated issues.",
      z.object({ count: z.number().int().min(1).max(10) }),
      async ({ count }) => {
        authorize(actor, workspace, "read");
        const raw = await source.call("list_issues", {
          ...repo,
          perPage: count,
        });
        const items = z.array(
          z.object({ number: issue, title: z.string(), state: z.string() }),
        );
        return z
          .union([
            items,
            z.object({ issues: items }).transform((r) => r.issues),
          ])
          .parse(raw)
          .slice(0, count);
      },
    ),
    tool(
      "draft_ticket_comment",
      "Preview or save a local comment draft.",
      z.object({
        number: issue,
        body: z.string().trim().min(1).max(1200),
        key: z.uuid(),
        dryRun: z.boolean().default(true),
      }),
      async ({ number, body, key, dryRun }) => {
        authorize(actor, workspace, "draft");
        const draft = { number, body: digest(body) };
        if (dryRun) return { draft, saved: false };
        const [stored] = await query<{ number: number; body: string }>(
          `insert into ticket_drafts(workspace,key,number,body) values($1,$2,$3,$4)
      on conflict(workspace,key) do update set body=ticket_drafts.body returning number,body`,
          [workspace, key, number, draft.body],
        );
        if (stored.number !== number || stored.body !== draft.body)
          throw Error("Draft key already used for different content");
        return { draft, saved: true };
      },
    ),
  ];
}
