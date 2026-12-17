import { inngest } from "./client";
import { advance, reminders } from "@/lib/inbox";
import { query } from "@/lib/db";
import { z } from "zod";
export const approval = inngest.createFunction(
  {
    id: "document-approval",
    retries: 3,
    triggers: [{ event: "document/received" }],
    onFailure: async ({ event }) => {
      await query(
        "update inbox set status='failed' where id=$1 and status in ('received','approved')",
        [z.uuid().parse(event.data.event.data.id)],
      );
    },
  },
  async ({ event, step }) => {
    const id = z.uuid().parse(event.data.id);
    const status = await step.run("extract-and-route", () => advance(id));
    if (status === "awaiting_review") {
      const decision = await step.waitForEvent("review", {
        event: "document/reviewed",
        match: "data.id",
        timeout: "3d",
      });
      if (!decision) await step.run("expire", () => reminders());
    }
    return step.run("resume", () => advance(id));
  },
);
export const daily = inngest.createFunction(
  {
    id: "daily-reminders",
    triggers: [{ cron: "0 9 * * *" }, { event: "reminders/requested" }],
  },
  async ({ step }) => step.run("remind-and-resume", () => reminders()),
);
import { pruneTelemetry, watch } from "@/lib/tracing";
export const monitor = inngest.createFunction(
  {
    id: "watch",
    triggers: [{ cron: "0 * * * *" }, { event: "watch/requested" }],
  },
  async ({ step }) =>
    step.run("check", async () => {
      await pruneTelemetry();
      return watch();
    }),
);
