import { chromium } from "playwright-core";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { readImage } from "@/lib/ocr";
import { extractLocal } from "@/lib/extract";
import { readPdf } from "./extract";
import expected from "../content/eval/documents/expected.json";
async function run() {
  const browser = await chromium.launch({ channel: "chrome" });
  const dir = await mkdtemp(join(tmpdir(), "eval-"));
  let hits = 0,
    fields = 0,
    kinds = 0;
  try {
    const page = await browser.newPage();
    for (const [file, label] of Object.entries(expected)) {
      const path = resolve("content/eval/documents", file);
      let text = await readFile(path, "utf8");
      if (file.endsWith(".html")) {
        await page.goto(pathToFileURL(path).href);
        if (label.kind === "invoice") {
          const pdf = join(dir, "invoice.pdf");
          await page.pdf({ path: pdf });
          text = await readPdf(pdf);
        } else text = await readImage(await page.screenshot());
      }
      const r = extractLocal(text);
      if (r.kind === label.kind) kinds++;
      const misses = [];
      for (const [key, value] of Object.entries(label.fields)) {
        fields++;
        if (Reflect.get(r.data, key) === value) hits++;
        else misses.push(key);
      }
      console.log(file, r.kind, misses.length ? misses : "OK");
    }
    console.log({ kinds, hits, fields });
  } finally {
    await browser.close();
    await rm(dir, { recursive: true, force: true });
  }
}
void run();
