import { NextResponse } from "next/server";

/**
 * The site needs no proxy. This file exists because, in this pnpm
 * workspace, Next.js otherwise picks up the WorkBot app's src/proxy.ts from
 * the repository root and fails to build it. The matcher matches no real
 * path, so this never runs.
 */
export function proxy(): NextResponse {
  return NextResponse.next();
}

export const config = { matcher: ["/__workbot-site-no-proxy"] };
