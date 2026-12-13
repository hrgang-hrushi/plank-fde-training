import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { AdminNav } from "@/components/admin-nav";

const pathname = vi.hoisted(() => ({ current: "/admin" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

function currentLink(html: string): string | undefined {
  return html.match(/<a[^>]*aria-current="page"[^>]*>([^<]*)<\/a>/)?.[1];
}

describe("AdminNav", () => {
  test("links to the overview and settings", () => {
    const html = renderToStaticMarkup(<AdminNav />);

    expect(html).toContain('href="/admin"');
    expect(html).toContain('href="/admin/settings"');
  });

  test("marks the overview as current on /admin", () => {
    pathname.current = "/admin";

    expect(currentLink(renderToStaticMarkup(<AdminNav />))).toBe("Overview");
  });

  test("marks settings as current on /admin/settings", () => {
    pathname.current = "/admin/settings";

    expect(currentLink(renderToStaticMarkup(<AdminNav />))).toBe("Settings");
  });
});
