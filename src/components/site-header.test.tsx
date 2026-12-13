import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test } from "vitest";
import { SiteHeader } from "@/components/site-header";

describe("SiteHeader", () => {
  test("renders the product name linking home, and links to requests, policies and the admin console", () => {
    const html = renderToStaticMarkup(<SiteHeader />);

    expect(html).toContain("WorkBot");
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/requests"');
    expect(html).toContain('href="/policies"');
    expect(html).toContain(">Policies</a>");
    expect(html).toContain('href="/admin"');
  });
});
