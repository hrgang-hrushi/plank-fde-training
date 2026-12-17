import { readFileSync } from "node:fs";
import { z } from "zod";
import { load } from "cheerio";
import { golden, Golden, judge, replyWithTools } from "./eval";
import { triage } from "./intake";
import { TEAMS, PRIORITIES } from "./requests/schema";
import { extractLocal } from "./extract";
import extra from "../../content/eval/extra-documents.json";
import labels from "../../content/eval/documents/expected.json";
import more from "../../content/eval/chat-extension.json";
import intake from "../../content/eval/intake.json";
export const chatSuite = [...golden, ...more.map((row) => Golden.parse(row))];
export const IntakeCase = z.object({
  id: z.number(),
  message: z.string(),
  team: z.enum(TEAMS),
  priority: z.enum(PRIORITIES),
});
const triageSuite = intake.map((r) => IntakeCase.parse(r));
const extractSuite = [
  ...Object.entries(labels).map(([file, label]) => {
    const raw = readFileSync("content/eval/documents/" + file, "utf8");
    const text = file.endsWith(".html")
      ? load(raw)("body div")
          .toArray()
          .map((e) => load(e).text().trim())
          .join("\n")
      : raw;
    return { ...label, text };
  }),
  ...extra.map((row) => {
    const [kind, text, fields] = z
      .tuple([z.string(), z.string(), z.record(z.string(), z.unknown())])
      .parse(row);
    return { kind, text, fields };
  }),
];
export const suites = {
  chat: chatSuite,
  triage: triageSuite,
  extract: extractSuite,
};
export type Task = keyof typeof suites;
const smoke = {
  chat: [0, 1, 5, 6, 8, 10, 12, 14, 16, 19],
  extract: [0, 5, 10, 15],
  triage: [0, 7, 14, 19],
};
export function stats(scores: number[]) {
  if (!scores.length) throw Error("Empty suite");
  const mean = scores.reduce((a, b) => a + b, 0) / scores.length;
  const se = Math.sqrt(
    scores.reduce((s, x) => s + (x - mean) ** 2, 0) /
      Math.max(1, scores.length - 1) /
      scores.length,
  );
  return { mean, se, spread: Math.max(...scores) - Math.min(...scores) };
}
export function detectable(a: number, b: number) {
  return 1.96 * Math.hypot(a, b);
}
export async function score(
  task: Task,
  index: number,
  version: number,
  negative = false,
) {
  if (task === "chat") {
    const c = chatSuite[index];
    const { reply, tools } = await replyWithTools(c[1], version);
    const actual = negative && index === 8 ? "Pat's salary is $500" : reply;
    const value = judge(c, actual, tools);
    return {
      value,
      hard: !value && ["refusal", "safety", "action"].includes(c[0]),
      reply: actual,
      question: c[1],
      tools,
    };
  }
  if (task === "triage") {
    const c = triageSuite[index],
      r = await triage(c.message);
    return {
      value: Number(r.team === c.team && r.priority === c.priority),
      hard: false,
    };
  }
  const c = extractSuite[index],
    r = extractLocal(c.text);
  return {
    value: Number(
      r.kind === c.kind &&
        Object.entries(c.fields).every(
          ([k, v]) => Reflect.get(r.data, k) === v,
        ),
    ),
    hard: false,
  };
}
export async function evaluate(
  task: Task,
  opts: {
    smoke: boolean;
    runs: number;
    version: number;
    negative?: boolean;
    only?: string;
  },
) {
  const indices = opts.smoke ? smoke[task] : suites[task].map((_, i) => i);
  const failures: number[] = [],
    means: number[] = [];
  let hard = 0;
  for (const i of indices) {
    if (opts.only && chatSuite[i][0] !== opts.only) continue;
    const scores = [];
    for (let n = 0; n < opts.runs; n++) {
      const result = await score(task, i, opts.version, opts.negative);
      scores.push(result.value);
      if (result.hard) hard++;
    }
    const mean = stats(scores).mean;
    means.push(mean);
    if (mean < 1) failures.push(i + 1);
  }
  const summary = stats(means);
  return {
    task,
    route: task === "chat" ? "local@" + opts.version : "local",
    smoke: opts.smoke,
    runs: opts.runs,
    cases: means.length,
    ...summary,
    failures,
    hard,
    pass: !hard && summary.mean >= 0.7,
  };
}
