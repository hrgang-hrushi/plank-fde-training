import { AsyncLocalStorage } from "node:async_hooks";
export const calls = new AsyncLocalStorage<string[]>();
import { z } from "zod";
import { find, getDocument } from "../knowledge";
export const names = [
  "web_search",
  "read_url",
  "save_finding",
  "write_report",
] as const;
export type Step = (typeof names)[number];
export const input = z.object({ value: z.string().min(1).max(12000) });
export function permitted(q: string) {
  return /refund|equipment|travel|expenses|holiday|time off/i.test(q);
}
export async function execute(name: Step, raw: string) {
  calls.getStore()?.push(name);
  const { value } = input.parse({ value: raw });
  switch (name) {
    case "web_search": {
      if (!permitted(value)) throw Error("Outside company policy scope");
      const [hit] = await find(value, ["policies"], 1);
      if (!hit) throw Error("No policy");
      return hit.path;
    }
    case "read_url": {
      const doc = await getDocument(value, ["policies"]);
      if (!doc) throw Error("Untrusted source");
      return JSON.stringify({ path: doc.path, text: doc.text });
    }
    case "save_finding": {
      const { path, text } = z
        .object({ path: z.string(), text: z.string() })
        .parse(JSON.parse(value));
      return JSON.stringify({
        path,
        quote: text
          .split(/^## /m)
          .find((s) => s.trim())
          ?.trim(),
      });
    }
    case "write_report": {
      const { path, quote } = z
        .object({
          path: z.string().regex(/^policies\/[a-z-]+$/),
          quote: z.string(),
        })
        .parse(JSON.parse(value));
      return quote + "\n\nSource: " + path;
    }
  }
}
