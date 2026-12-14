import { NextResponse, type NextRequest } from "next/server";
import { VISITOR_COOKIE, VISITOR_COOKIE_MAX_AGE_SECONDS } from "@/lib/visitor";

/**
 * Runs before each page request (Next.js 16 Proxy, formerly middleware).
 * Gives every visitor an anonymous id, a random UUID in an httpOnly cookie,
 * which analytics uses as the PostHog distinct_id.
 */
export function proxy(request: NextRequest): NextResponse {
  if (request.cookies.has(VISITOR_COOKIE)) return NextResponse.next();

  const visitorId = crypto.randomUUID();
  // Also set it on this request, so the page being rendered sees it.
  request.cookies.set(VISITOR_COOKIE, visitorId);
  const response = NextResponse.next({ request: { headers: request.headers } });
  response.cookies.set(VISITOR_COOKIE, visitorId, {
    httpOnly: true,
    sameSite: "lax",
    secure: request.nextUrl.protocol === "https:",
    path: "/",
    maxAge: VISITOR_COOKIE_MAX_AGE_SECONDS,
  });
  return response;
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
  ],
};
