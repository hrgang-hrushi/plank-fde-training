---
name: api-route
description: Scaffold a Next.js App Router API route with Zod validation, shared types and tests. Use when asked to add an API endpoint.
argument-hint: <name> [METHODS...]
---

Create the API route `/api/$0`. Arguments: `$ARGUMENTS`. The first word is the route name; the rest are HTTP methods (default `GET`).

If `src/app/api/$0/` already exists, stop and say so. Follow `AGENTS.md`, and match the style of `src/app/api/health/route.ts`.

Create 3 files in `src/app/api/$0/`:

1. `types.ts`: Zod schemas (`import { z } from "zod"`) for each method's request body or query and its response, plus types inferred with `z.infer`. Export schemas as `<Method>RequestSchema` / `<Method>ResponseSchema`.
2. `route.ts`: one exported async function per method, taking `Request`. Parse input with `safeParse`; also catch invalid JSON. Status codes:
   - `400` with `{ error: "Invalid request", issues: result.error.issues }` for invalid input or bad JSON
   - `404` with `{ error: "Not found" }` when a requested resource does not exist
   - `409` with `{ error: "Conflict" }` when the request conflicts with existing state
   - `200` (or `201` for a create) with `Response.json(...)` on success
     Only include the 404 and 409 branches when the route has a resource or state they apply to. Read configuration from `@/lib/config`, never `process.env`.
3. `route.test.ts`: Vitest tests that import the handlers and call them with `new Request("http://localhost/api/$0", ...)`. One test per method for the success case, plus one test with invalid input that expects 400.

Run `pnpm test` and `pnpm typecheck`, fix until both pass, then list the files created.
