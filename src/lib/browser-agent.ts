import { chromium } from "playwright-core";
import { z } from "zod";

const invoices = new Map([
  ["INV-4411", "Paid"],
  ["INV-4400", "Pending"],
]);
const origin = "https://workbot-portal.invalid";
const reason = z.string().min(1);
const action = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("fill"),
    invoice: z.string().regex(/^INV-\d{4}$/),
    why: reason,
  }),
  z.object({ type: z.literal("search"), why: reason }),
  z.object({ type: z.literal("read"), why: reason }),
]);
export type Action = z.infer<typeof action>;

export async function browseInvoice(
  goal: string,
  on?: (action: Action) => void,
) {
  const invoice = goal.match(/\bINV-\d{4}\b/i)?.[0].toUpperCase();
  if (!invoice)
    throw new Error("Provide an invoice reference such as INV-4411.");
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    timeout: 15_000,
  });
  try {
    const context = await browser.newContext({ serviceWorkers: "block" });
    await context.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (
        url.origin !== origin ||
        url.pathname !== "/" ||
        route.request().method() !== "GET"
      ) {
        await route.abort();
        return;
      }
      const reference = url.searchParams.get("invoice") ?? "";
      const status = reference
        ? (invoices.get(reference) ?? "Invoice not found")
        : "";
      await route.fulfill({
        contentType: "text/html",
        body: `<!doctype html><title>Legacy invoice portal</title><main><h1>Invoice lookup</h1>
        <form><label>Invoice reference <input name="invoice" required></label><button>Search</button></form>
        <p role="status">${status}</p></main>`,
      });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5_000);
    page.on("dialog", (dialog) => void dialog.dismiss());
    await page.goto(origin, { waitUntil: "domcontentloaded" });
    const plan: Action[] = [
      { type: "fill", invoice, why: "Enter the requested invoice reference." },
      { type: "search", why: "Run the invoice lookup." },
      { type: "read", why: "Read the payment status from the result." },
    ];
    for (const step of plan) {
      const parsed = action.parse(step);
      on?.(parsed);
      if (parsed.type === "fill")
        await page.getByLabel("Invoice reference").fill(parsed.invoice);
      if (parsed.type === "search") {
        await Promise.all([
          page.waitForURL(
            (url) =>
              url.origin === origin &&
              url.searchParams.get("invoice") === invoice,
          ),
          page.getByRole("button", { name: "Search" }).click(),
        ]);
      }
      if (parsed.type === "read") {
        return { invoice, status: await page.getByRole("status").innerText() };
      }
    }
    throw new Error("The browser did not return an invoice status.");
  } finally {
    await browser.close();
  }
}
