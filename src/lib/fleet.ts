import { readFileSync, readdirSync } from "node:fs";
import { z } from "zod";
import { sections, find, type Section } from "./knowledge";
const fixture = z.object({
  id: z.string().regex(/^F-\d\d$/),
  section: z.enum(sections),
  source: z.string(),
  question: z.string().min(5),
  issue: z.number().int(),
});
export function tasks() {
  const dir = "content/eval/retrieval/";
  const seen = new Set<string>();
  return readdirSync(dir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => {
      const row = fixture.parse(JSON.parse(readFileSync(dir + name, "utf8")));
      if (
        row.id + ".json" !== name ||
        seen.has(row.source) ||
        !row.source.startsWith(row.section + "/")
      )
        throw Error("Invalid ownership " + name);
      seen.add(row.source);
      return row;
    });
}
export async function checkTask(row: ReturnType<typeof tasks>[number]) {
  const results = await find(row.question, [row.section], 5);
  const other: Section[] = sections.filter((s) => s !== row.section);
  const outside = await find(row.question, other, 100);
  return {
    id: row.id,
    issue: row.issue,
    rank: results.findIndex((r) => r.path === row.source) + 1,
    leak: outside.some((r) => r.path === row.source),
  };
}
