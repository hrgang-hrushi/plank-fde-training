import { NextRequest } from "next/server";
import { describe, expect, test } from "vitest";
import { VISITOR_COOKIE } from "@/lib/visitor";
import { config, proxy } from "./proxy";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe("proxy", () => {
  test("gives a new visitor a random visitor cookie, readable by this request too", () => {
    const response = proxy(
      new NextRequest("https://workbot.test/requests/new"),
    );

    const cookie = response.cookies.get(VISITOR_COOKIE);
    expect(cookie?.value).toMatch(UUID);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe("lax");
    expect(cookie?.secure).toBe(true);
    // Forwarded to the page being rendered, so its first event has the id.
    expect(response.headers.get("x-middleware-request-cookie")).toContain(
      `${VISITOR_COOKIE}=${cookie?.value}`,
    );
  });

  test("leaves a returning visitor's cookie alone", () => {
    const request = new NextRequest("https://workbot.test/requests", {
      headers: { cookie: `${VISITOR_COOKIE}=existing-id` },
    });

    const response = proxy(request);

    expect(response.cookies.get(VISITOR_COOKIE)).toBeUndefined();
  });

  test("does not set Secure on plain http (local dev)", () => {
    const response = proxy(new NextRequest("http://localhost:3000/"));

    expect(response.cookies.get(VISITOR_COOKIE)?.secure).toBe(false);
  });

  test("skips API routes, Next.js assets and the icons", () => {
    expect(config.matcher).toEqual([
      "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
    ]);
  });
});
