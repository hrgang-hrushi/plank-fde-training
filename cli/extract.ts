import { execFile } from "node:child_process";
import { mkdtemp, open, readFile, readdir, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { readImage } from "@/lib/ocr";
import { parseArgs } from "node:util";
import { DocumentKind } from "@/lib/document-model";
import { extractLocal } from "@/lib/extract";
import { readPage } from "@/lib/web";

const run = promisify(execFile);
export async function readPdf(filename: string) {
  const folder = await mkdtemp(path.join(tmpdir(), "workbot-extract-"));
  try {
    await run(
      "pdftoppm",
      [
        "-f",
        "1",
        "-l",
        "5",
        "-scale-to",
        "1400",
        "-png",
        path.resolve(filename),
        path.join(folder, "page"),
      ],
      { timeout: 30_000 },
    );
    const images = (await readdir(folder))
      .filter((name) => /^page-\d+\.png$/.test(name))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const pages: string[] = [];
    for (const image of images)
      pages.push(await readImage(await readFile(path.join(folder, image))));
    return pages.join("\n");
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { as: { type: "string" } },
  });
  const [source] = positionals;
  if (!source)
    throw new Error(
      "Usage: pnpm extract <text file or public URL> [--as invoice|email|letter|job]",
    );
  const kind = values.as ? DocumentKind.parse(values.as) : undefined;
  let text: string;
  if (/^https?:\/\//i.test(source)) text = await readPage(source);
  else {
    const info = await stat(source);
    if (!info.isFile() || info.size > 10_000_000)
      throw new Error("Choose a file under 10 MB.");
    if (/\.pdf$/i.test(source)) text = await readPdf(source);
    else if (/\.(?:png|jpe?g|webp)$/i.test(source))
      text = await readImage(await readFile(source));
    else {
      const file = await open(source, "r");
      try {
        const bytes = Buffer.alloc(80_000);
        const { bytesRead } = await file.read(bytes);
        text = bytes.subarray(0, bytesRead).toString("utf8");
      } finally {
        await file.close();
      }
    }
  }
  console.log(JSON.stringify(extractLocal(text, kind), null, 2));
}
if (process.argv[1]?.endsWith("extract.ts"))
  void main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  });
