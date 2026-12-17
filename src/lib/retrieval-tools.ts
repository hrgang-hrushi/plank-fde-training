import { z } from "zod";
import {
  chunksOf,
  find,
  getDocument,
  listDocuments,
  sections,
  type Section,
} from "./knowledge";
import { tool } from "./tools";

export const customerSections = ["faq", "policies"] as const;

export function knowledgeTools(allowed: readonly Section[] = sections) {
  async function read(path: string) {
    const document = await getDocument(path, allowed);
    if (!document) throw new Error("There is no document at that path.");
    return document;
  }
  return [
    tool(
      "find",
      "Search for relevant knowledge sections before reading them with cat.",
      z.object({ query: z.string().min(1).max(500) }),
      async ({ query }) =>
        (await find(query, allowed)).map(({ id, title, heading, score }) => ({
          path: id,
          title,
          heading,
          score,
        })),
    ),
    tool(
      "ls",
      "List sections, documents in a section, or headings in a document.",
      z.object({ path: z.string().max(200).optional() }),
      async ({ path }) => {
        if (!path) return allowed;
        if (!path.includes("/")) {
          if (!allowed.includes(path as Section))
            throw new Error("There is no document at that path.");
          return listDocuments([path as Section]);
        }
        return chunksOf(await read(path)).map(({ id, heading }) => ({
          path: id,
          heading,
        }));
      },
    ),
    tool(
      "cat",
      "Read one knowledge document or section returned by find or ls.",
      z.object({ path: z.string().min(1).max(200) }),
      async ({ path }) => {
        const [file, heading] = path.split("#");
        const document = await read(file);
        if (heading === undefined) return document;
        const chunk = chunksOf(document).find((item) => item.id === path);
        if (!chunk) throw new Error("There is no document at that path.");
        return chunk;
      },
    ),
    tool(
      "grep",
      "Find a literal phrase in a document or across your allowed sections.",
      z.object({
        pattern: z.string().min(1).max(160),
        path: z.string().max(200).optional(),
      }),
      async ({ pattern, path }) => {
        const documents = path
          ? [await read(path)]
          : await Promise.all((await listDocuments(allowed)).map(read));
        const needle = pattern.toLowerCase();
        return documents
          .flatMap(chunksOf)
          .flatMap((chunk) =>
            chunk.text
              .split("\n")
              .filter((line) => line.toLowerCase().includes(needle))
              .map((line) => ({ path: chunk.id, line })),
          )
          .slice(0, 30);
      },
    ),
  ];
}
