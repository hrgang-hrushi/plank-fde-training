import { writeFileSync, renameSync, readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { tasks, checkTask } from "@/lib/fleet";
import { closeAppDatabase } from "@/lib/db";
import { z } from "zod";
import { execFileSync } from "node:child_process";
const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    local: { type: "string", default: "6" },
    cloud: { type: "string", default: "0" },
    batch: { type: "string", default: "6" },
  },
});
const state = ".fleet.json";
const rows = tasks();
type Result = Awaited<ReturnType<typeof checkTask>> & {
  ms: number;
  state: string;
};
const count = z.coerce.number().int().min(1).max(12);
async function dispatch() {
  if (values.cloud !== "0") throw Error("Cloud execution disabled");
  const pending = rows.slice(),
    results: Result[] = [];
  function save() {
    writeFileSync(
      state + ".tmp",
      JSON.stringify({ results, queued: pending.map((r) => r.id) }),
    );
    renameSync(state + ".tmp", state);
  }
  save();
  await Promise.all(
    Array.from({ length: count.parse(values.local) }, async () => {
      for (let row = pending.shift(); row; row = pending.shift()) {
        const start = performance.now();
        const r = {
          id: row.id,
          issue: row.issue,
          state: "running",
          ms: 0,
          rank: 0,
          leak: false,
        };
        results.push(r);
        save();
        try {
          Object.assign(r, await checkTask(row));
          r.state = r.rank && !r.leak ? "passed" : "failed";
        } catch (error) {
          console.error(row.id, error);
          r.state = "failed";
        }
        r.ms = Math.round(performance.now() - start);
        save();
      }
    }),
  );
  if (results.some((r) => r.state !== "passed")) process.exitCode = 1;
}
async function main() {
  const cmd = positionals[0];
  if (cmd === "queue") {
    const prs = JSON.parse(
      execFileSync(
        "gh",
        [
          "pr",
          "list",
          "--base",
          "main",
          "--json",
          "number,isDraft,headRefOid,statusCheckRollup,mergeable,reviewDecision",
        ],
        { encoding: "utf8" },
      ),
    ) as {
      number: number;
      isDraft: boolean;
      headRefOid: string;
      mergeable: string;
      reviewDecision: string;
      statusCheckRollup: {
        name?: string;
        state?: string;
        conclusion?: string;
      }[];
    }[];
    console.table(
      prs
        .filter(
          (p) =>
            !p.isDraft &&
            p.mergeable === "MERGEABLE" &&
            p.reviewDecision !== "CHANGES_REQUESTED" &&
            p.statusCheckRollup.some((c) => c.name === "check") &&
            p.statusCheckRollup.every(
              (c) => (c.conclusion ?? c.state) === "SUCCESS",
            ),
        )
        .slice(0, count.parse(values.batch))
        .map(({ number, headRefOid }) => ({ number, headRefOid })),
    );
    return;
  }
  if (cmd === "run" || cmd === "dispatch") await dispatch();
  else if (!["status", "report"].includes(cmd))
    throw Error("Choose dispatch, run, queue, status or report");
  const { results, queued } = JSON.parse(readFileSync(state, "utf8")) as {
    results: Result[];
    queued: string[];
  };
  if (cmd === "status")
    console.table([
      ...results,
      ...queued.map((id) => ({ id, state: "queued" })),
    ]);
  const times = results.map((r) => r.ms).sort((a, b) => a - b);
  console.log({
    passed: results.filter((r) => r.state === "passed").length,
    total: rows.length,
    queued: queued.length,
    p50ms: times[Math.ceil(times.length * 0.5) - 1],
    p90ms: times[Math.ceil(times.length * 0.9) - 1],
  });
}
void main().finally(closeAppDatabase);
