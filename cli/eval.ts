import { parseArgs } from "node:util";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { z } from "zod";
import { closeAppDatabase } from "@/lib/db";
import { evaluate, detectable } from "@/lib/eval-suite";
async function run() {
  const { values: v } = parseArgs({
    options: {
      task: { type: "string" },
      prompt: { type: "string", default: "chat@1" },
      only: { type: "string" },
      runs: { type: "string", default: "1" },
      smoke: { type: "boolean" },
      gate: { type: "boolean" },
      record: { type: "boolean" },
      negative: { type: "boolean" },
    },
  });
  const task = z
    .enum(["all", "chat", "triage", "extract"])
    .parse(v.task ?? (v.only ? "chat" : "all"));
  if (v.only && task !== "chat") throw Error("Use --only with chat");
  const version = Number(
    z.enum(["chat@1", "chat@2"]).parse(v.prompt).slice(-1),
  );
  const runs = z.coerce.number().int().min(1).max(10).parse(v.runs);
  const path = "content/eval/runs.json";
  type Row = Awaited<ReturnType<typeof evaluate>> & { at: string };
  const history: Row[] = existsSync(path)
    ? JSON.parse(readFileSync(path, "utf8"))
    : [];
  for (const name of ["chat", "triage", "extract"] as const) {
    if (task !== "all" && task !== name) continue;
    const result = await evaluate(name, {
      version,
      runs,
      only: v.only,
      smoke: !!v.smoke,
      negative: v.negative,
    });
    const prior = history.findLast(
      (r) =>
        r.task === name &&
        r.smoke === result.smoke &&
        r.route === result.route &&
        r.cases === result.cases,
    );
    if (prior && prior.mean - result.mean > detectable(prior.se, result.se))
      console.warn("Score dropped beyond sampling margin", name);
    console.log(name, JSON.stringify(result));
    if (!result.pass && v.gate) process.exitCode = 1;
    if (v.record && !v.only)
      history.push({ ...result, at: new Date().toISOString() });
  }
  if (v.record) writeFileSync(path, JSON.stringify(history, null, 2) + "\n");
}
void run().finally(closeAppDatabase);
