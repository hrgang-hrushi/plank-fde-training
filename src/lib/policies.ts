import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import YAML from "yaml";
import { z } from "zod";
import { TEAMS } from "@/lib/requests/schema";

/** Where the policy Markdown files live, relative to the project root. */
export const POLICIES_DIR = path.join(
  process.cwd(),
  "content",
  "knowledge",
  "policies",
);

const MARKDOWN_EXTENSION = ".md";
/** Folder instructions for Claude Code, not a policy. */
const INSTRUCTIONS_FILE = "CLAUDE.md";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Front matter is parsed with YAML's core schema, which has no timestamp
 * type: `updated: 2026-11-02` stays the string the author wrote. (The default
 * YAML 1.1 parser turns it into a Date and rolls 2026-02-30 over to March.)
 */
const MATTER_OPTIONS = {
  engines: {
    yaml: (source: string) =>
      (YAML.parse(source, { schema: "core" }) ?? {}) as object,
  },
};

export const PolicyFrontMatterSchema = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  team: z.enum(TEAMS),
  updated: z.iso.date(),
});

export type PolicyFrontMatter = z.infer<typeof PolicyFrontMatterSchema>;
export type Policy = Readonly<
  PolicyFrontMatter & { slug: string; body: string }
>;

/** Parses one policy file. Throws, naming the file, if anything is invalid. */
export function parsePolicy(slug: string, raw: string): Policy {
  if (!SLUG_PATTERN.test(slug)) {
    throw new Error(
      `Invalid policy file name "${slug}${MARKDOWN_EXTENSION}": use lowercase-kebab-case.`,
    );
  }

  const { data, content } = matter(raw, MATTER_OPTIONS);
  const result = PolicyFrontMatterSchema.safeParse(data);
  if (!result.success) {
    throw new Error(
      `Invalid front matter in policy "${slug}${MARKDOWN_EXTENSION}":\n${z.prettifyError(result.error)}`,
    );
  }

  return Object.freeze({ ...result.data, slug, body: content });
}

/** Reads and validates every policy in `dir`, sorted by title. */
export async function loadPolicies(
  dir: string = POLICIES_DIR,
): Promise<readonly Policy[]> {
  // `dir` is a variable, so tell Turbopack not to trace the whole project;
  // next.config.ts includes content/policies in the trace explicitly.
  const dirPath = path.resolve(/*turbopackIgnore: true*/ dir);
  const fileNames = (await readdir(dirPath)).filter(
    (name) => name.endsWith(MARKDOWN_EXTENSION) && name !== INSTRUCTIONS_FILE,
  );

  const policies = await Promise.all(
    fileNames.map(async (fileName) => {
      const filePath = path.join(/*turbopackIgnore: true*/ dirPath, fileName);
      const raw = await readFile(filePath, "utf8");
      return parsePolicy(path.basename(fileName, MARKDOWN_EXTENSION), raw);
    }),
  );

  return Object.freeze(
    [...policies].sort((a, b) => a.title.localeCompare(b.title)),
  );
}

/** Every policy, cached: the files only change with a deploy. */
export async function listPolicies(): Promise<readonly Policy[]> {
  "use cache";
  return loadPolicies();
}

/** One policy by slug, or null when there is none. */
export async function getPolicy(slug: string): Promise<Policy | null> {
  "use cache";
  const policies = await loadPolicies();
  return policies.find((policy) => policy.slug === slug) ?? null;
}

const words = (text: string) =>
  (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).map((word) =>
    word.length > 4 ? word.replace(/([^s])s$/, "$1") : word,
  );

export async function searchPolicies(question: string) {
  const common = new Set([
    "a",
    "an",
    "the",
    "can",
    "i",
    "to",
    "of",
    "for",
    "is",
    "it",
    "what",
    "how",
    "do",
    "does",
    "and",
    "in",
  ]);
  const terms = new Set(words(question).filter((word) => !common.has(word)));
  return (await loadPolicies())
    .map(({ slug, title, body }) => {
      const titleWords = new Set(words(title));
      const lines = body
        .split("\n")
        .filter((line) => words(line).some((word) => terms.has(word)));
      const score =
        lines.length +
        [...terms].filter((word) => titleWords.has(word)).length * 3;
      return { slug, title, lines, score };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score);
}
