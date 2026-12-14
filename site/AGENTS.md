# WorkBot site

The public marketing page for WorkBot: one static landing page that says what WorkBot is and what it does. It has no data.

## What it is not

- Not the app. The WorkBot app lives at the repo root (`src/`); this folder is a separate Next.js app (`workbot-site`).
- No auth, no API routes (`route.ts`), no Server Actions.
- No environment variables (`process.env`), no secrets, no analytics, no links to the internal app's URL.
- Nothing imported from the root `src/`. The `@/*` alias here points to `site/src/`.
- Server Components only; no `"use client"`.
- `src/proxy.ts` is a no-op on purpose: without it, Next.js builds the app's root `src/proxy.ts` into the site and fails. Leave it in place.

## Commands

Run from the repo root with `pnpm --filter workbot-site <script>`, or from inside `site/`:

- `pnpm dev` runs the site on port 3001 (the app uses 3000).
- `pnpm build` / `pnpm start` builds and serves it on port 3001.
- `pnpm check` runs ESLint (no warnings), `tsc --noEmit`, then `next build`. The root `pnpm check` runs it last.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
