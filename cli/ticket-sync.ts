import { config } from "@/lib/config";
import { Principal, authorize } from "@/lib/workspace-access";
import { workspaceOf } from "@/lib/workspace-config";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { cachedRecords, mapGithub, syncRecord } from "@/lib/unified";
import { closeAppDatabase } from "@/lib/db";
async function run() {
  const [command, path, workspace = "training"] = process.argv.slice(2);
  const actor = Principal.parse(JSON.parse(config.ticketPrincipal ?? "null"));
  authorize(actor, workspace, command === "read" ? "read" : "sync");
  if (command === "read") {
    console.log(
      JSON.stringify(
        await cachedRecords(
          workspace,
          "ticket",
          workspaceOf(workspace).cacheSeconds,
        ),
        null,
        2,
      ),
    );
    return;
  }
  const channel = z.enum(["pull", "reconcile", "webhook"]).parse(command);
  for (const raw of z
    .array(z.unknown())
    .max(100)
    .parse(JSON.parse(readFileSync(path, "utf8")))) {
    const entry = mapGithub(raw);
    const changed = await syncRecord(workspace, "github", entry, channel);
    console.log(
      JSON.stringify({
        id: entry.id,
        changed,
        missedEvent: changed && channel === "reconcile",
      }),
    );
  }
}
void run().finally(closeAppDatabase);
