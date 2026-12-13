# API routes (`src/app/api/`)

Loaded when you read or edit a file in this folder. The project-wide rules are in the root `AGENTS.md`.

## Shape of a route

A route is a folder with 3 files. `/api-route <name> [METHODS]` scaffolds them.

- `types.ts`: Zod schemas for each method's request and response, and the types inferred from them. **The schemas are the contract.** Change them first, and the tests and handler follow.
- `route.ts`: one exported async function per HTTP method (`GET`, `POST`, `PATCH`, …). Dynamic segments read `params` as a promise.
- `route.test.ts`: Vitest tests that call the handlers with `new Request(...)` and parse every response through its response schema. Cover one success case per method, plus each error status the route can return.

`src/app/api/requests/` is the reference example.

## Handlers stay thin

A handler parses the input, calls a function in `src/lib/`, and maps the result to a response. It holds no business logic of its own: validation rules, state transitions and storage live in `src/lib/` and are tested there. Read configuration from `@/lib/config`, never `process.env`.

A handler that reads data which changes at runtime calls `await connection()` from `next/server` first, so Next.js does not prerender it at build time. In tests, mock `next/server` as `route.test.ts` in `requests/` does.

## Status codes

| Status | When                                                             | Body                                                              |
| ------ | ---------------------------------------------------------------- | ----------------------------------------------------------------- |
| `200`  | Success                                                          | The resource, or `{ <plural>: [...] }` for a list                 |
| `201`  | Created                                                          | The created resource                                              |
| `400`  | Invalid input or invalid JSON                                    | `{ error: "Invalid request", issues: [{ code, message, path }] }` |
| `404`  | Unknown id                                                       | `{ error: "Not found" }`                                          |
| `409`  | Conflicts with the current state (e.g. an illegal status change) | `{ error: "Conflict", ... }`                                      |

Never return a stack trace or an internal error message. Let unexpected errors throw, and Next.js answers `500`.
