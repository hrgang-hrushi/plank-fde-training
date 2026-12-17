import { parseArgs } from "node:util";
import { scrape, Supplier, suppliersFromMarkup } from "@/lib/scrape";

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { pages: { type: "string", default: "1" } },
  });
  const [url] = positionals;
  const pages = Number(values.pages);
  if (!url || !Number.isInteger(pages) || pages < 1 || pages > 10)
    throw new Error("Usage: pnpm scrape <url> [--pages 1-10]");
  console.log(
    JSON.stringify(
      await scrape(url, Supplier, undefined, {
        pages,
        extract: suppliersFromMarkup,
      }),
      null,
      2,
    ),
  );
}
void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
