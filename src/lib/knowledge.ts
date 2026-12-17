import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { query } from "./db";

export const sections = ["policies", "manuals", "it", "faq", "people"] as const;
export type Section = (typeof sections)[number];
const root = path.join(process.cwd(), "content", "knowledge");

export async function listDocuments(allowed: readonly Section[] = sections) {
  const groups = await Promise.all(
    allowed.map(async (section) => {
      const directory = path.join(/*turbopackIgnore: true*/ root, section);
      return (await readdir(directory))
        .filter((file) => /^[a-z0-9][a-z0-9-]*\.md$/.test(file))
        .sort()
        .map((file) => `${section}/${file.slice(0, -3)}`);
    }),
  );
  return groups.flat();
}

export async function getDocument(
  location: string,
  allowed: readonly Section[] = sections,
) {
  const [section, slug, extra] = location.split("/");
  if (
    extra !== undefined ||
    !allowed.includes(section as Section) ||
    !/^[a-z0-9][a-z0-9-]*$/.test(slug ?? "")
  )
    return null;
  try {
    const file = path.join(
      /*turbopackIgnore: true*/ root,
      section,
      `${slug}.md`,
    );
    const { data, content } = matter(await readFile(file, "utf8"));
    if (typeof data.title !== "string" || typeof data.owner !== "string") {
      throw new Error(`Invalid knowledge metadata for ${location}.`);
    }
    return {
      path: location,
      section: section as Section,
      title: data.title,
      text: content.trim(),
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      error.code === "ENOENT"
    )
      return null;
    throw error;
  }
}

type Document = NonNullable<Awaited<ReturnType<typeof getDocument>>>;

export function chunksOf(document: Document) {
  const blocks = document.text.split(/^##\s+/m);
  const intro = blocks.shift()?.trim();
  const chunks = blocks.map((block, index) => {
    const end = block.indexOf("\n");
    return {
      ...document,
      heading: end < 0 ? block.trim() : block.slice(0, end).trim(),
      text: end < 0 ? "" : block.slice(end).trim(),
      id: `${document.path}#${index + 1}`,
    };
  });
  if (intro || !chunks.length)
    chunks.unshift({
      ...document,
      heading: document.title,
      text: intro ?? "",
      id: `${document.path}#0`,
    });
  return chunks;
}

export async function indexKnowledge() {
  const paths = await listDocuments();
  const docs = (
    await Promise.all(paths.map((item) => getDocument(item)))
  ).filter((item) => item !== null);
  const chunks = docs.flatMap(chunksOf);
  await query(
    `with incoming as (
      select * from jsonb_to_recordset($1::jsonb) as i(id text, path text, section text, title text, heading text, text text)
    ), removed as (
      delete from chunks where id not in (select id from incoming)
    )
    insert into chunks (id, path, section, title, heading, text)
    select id, path, section, title, heading, text from incoming
    on conflict (id) do update set path=excluded.path, section=excluded.section,
      title=excluded.title, heading=excluded.heading, text=excluded.text`,
    [JSON.stringify(chunks)],
  );
  return { documents: docs.length, chunks: chunks.length };
}

let initialIndex: Promise<unknown> | undefined;
async function ensureIndex() {
  initialIndex ??= (async () => {
    const present = await query("select 1 from chunks limit 1");
    if (!present.length) await indexKnowledge();
  })().catch((error) => {
    initialIndex = undefined;
    throw error;
  });
  await initialIndex;
}

export async function find(
  question: string,
  allowed: readonly Section[] = sections,
  limit = 10,
) {
  const terms = [
    ...new Set(question.toLowerCase().match(/[a-z0-9]+/g) ?? []),
  ].slice(0, 32);
  if (!terms.length) return [];
  await ensureIndex();
  return query<{
    id: string;
    path: string;
    title: string;
    heading: string;
    text: string;
    score: number;
  }>(
    `with q as (select to_tsquery('english', $1) as terms)
     select id, path, title, heading, text, ts_rank(search, q.terms) as score
     from chunks cross join q where section in (select jsonb_array_elements_text($2::jsonb))
       and search @@ q.terms order by score desc, id limit $3`,
    [terms.join(" | "), JSON.stringify(allowed), limit],
  );
}
