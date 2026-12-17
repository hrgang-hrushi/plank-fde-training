import { expect, test } from "vitest";
import { nextLink, scrape, Supplier, suppliersFromMarkup } from "./scrape";

const start = "https://supplier.example/catalog";
const second = "https://supplier.example/catalog?page=2";
const supplier = (name: string) =>
  `<article itemscope itemtype="https://schema.org/LocalBusiness"><h2 itemprop="name">${name}</h2></article>`;

test("pagination accepts same-origin links and rejects different origins", () => {
  expect(nextLink('<link rel="next" href="?page=2">', start)).toBe(second);
  expect(nextLink('<a href="?page=2">Older</a>', start)).toBe(second);
  expect(
    nextLink('<a rel="next" href="//other.example/catalog">Next</a>', start),
  ).toBeUndefined();
});

test("supplier extraction follows pages, retains absent fields as null and stops on a cycle", async () => {
  const read = async (url: string) => ({
    url,
    type: "text/html",
    html:
      url === start
        ? supplier("First supplier") + '<a rel="next" href="?page=2">Next</a>'
        : supplier("Second supplier") +
          '<a rel="next" href="/catalog">Next</a>',
  });
  const output = await scrape(start, Supplier, undefined, {
    pages: 3,
    extract: suppliersFromMarkup,
    read,
  });
  expect(output.map(({ name, hours }) => [name, hours])).toEqual([
    ["First supplier", null],
    ["Second supplier", null],
  ]);
});

test("a failed page read remains an error", async () => {
  await expect(
    scrape(start, Supplier, undefined, {
      extract: suppliersFromMarkup,
      read: async () => {
        throw new Error("Page returned HTTP 404.");
      },
    }),
  ).rejects.toThrow("HTTP 404");
});
