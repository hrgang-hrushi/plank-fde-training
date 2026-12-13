import type { z } from "zod";
import { RequestInputSchema, type WorkRequest } from "./schema";

// In-memory store, newest first. Shared through globalThis so it survives
// hot reloads in development. Replaced by a database in WB-18.
type Store = { requests: readonly WorkRequest[] };
const globalStore = globalThis as typeof globalThis & {
  __workbotRequests?: Store;
};
const store: Store = (globalStore.__workbotRequests ??= { requests: [] });

export type CreateRequestResult =
  { ok: true; request: WorkRequest } | { ok: false; error: z.ZodError };

export function createRequest(input: unknown): CreateRequestResult {
  const parsed = RequestInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error };

  // Frozen, so callers cannot change a stored request through a returned reference.
  const request: WorkRequest = Object.freeze({
    ...parsed.data,
    id: crypto.randomUUID(),
    status: "open",
    createdAt: new Date().toISOString(),
  });
  store.requests = [request, ...store.requests];
  return { ok: true, request };
}

export function listRequests(): WorkRequest[] {
  return [...store.requests];
}

/** Empties the store. For tests only. */
export function resetRequests(): void {
  store.requests = [];
}
