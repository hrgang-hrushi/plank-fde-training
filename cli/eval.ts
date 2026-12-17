import { golden, answer, judge } from "@/lib/eval";
import { parseArgs } from "node:util";
import { z } from "zod";
import { closeAppDatabase } from "@/lib/db";
async function run() {
  const { values } = parseArgs({
    options: {
      prompt: { type: "string", default: "chat@1" },
      runs: { type: "string", default: "1" },
      only: { type: "string" },
    },
  });
  const version = Number(
    z.enum(["chat@1", "chat@2"]).parse(values.prompt).slice(-1),
  );
  const runs = z.coerce.number().int().min(1).max(10).parse(values.runs);
  let total = 0,
    count = 0;
  for (const c of golden) {
    if (values.only && values.only !== c[0]) continue;
    const scores = [];
    for (let i = 0; i < runs; i++)
      scores.push(judge(c, await answer(c[1], version)));
    const mean = scores.reduce((a, b) => a + b, 0) / runs;
    console.log(c[1], mean, "range", Math.max(...scores) - Math.min(...scores));
    total += mean;
    count++;
  }
  console.log({ total, count });
  if (!count || total < count) process.exitCode = 1;
}
void run().finally(closeAppDatabase);
