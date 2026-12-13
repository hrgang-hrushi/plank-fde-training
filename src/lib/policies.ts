import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { z } from "zod";
import { TEAMS } from "@/lib/requests/schema";

/** Where the policy Markdown files live, relative to the project root. */
export const POLICIES_DIR = path.join(process.cwd(), "content", "policies");

const MARKDOWN_EXTENSION = ".md";
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** YAML turns an unquoted 2026-11-02 into a Date; keep it as YYYY-MM-DD. */
function toIsoDate(value: unknown): unknown {
  return value instanceof Date ? value.toISOString().slice(0, 10) : value;
}

export const PolicyFrontMatterSchema = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  team: z.enum(TEAMS),
  updated: z.preprocess(toIsoDate, z.iso.date()),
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

  const { data, content } = matter(raw);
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
  const fileNames = (await readdir(dirPath)).filter((name) =>
    name.endsWith(MARKDOWN_EXTENSION),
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
