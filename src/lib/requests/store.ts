import { Redis } from "@upstash/redis";
import type { z } from "zod";
import { config } from "@/lib/config";
import {
  chooseRepository,
  createMemoryRepository,
  type RequestRepository,
} from "./repository";
import {
  RequestInputSchema,
  StatusSchema,
  type Status,
  type WorkRequest,
} from "./schema";
import { canTransition } from "./transitions";

// Both live on globalThis so they survive hot reloads and module reloads.
const globalStore = globalThis as typeof globalThis & {
  __workbotMemory?: ReturnType<typeof createMemoryRepository>;
  __workbotRepository?: RequestRepository;
};

function memory() {
  globalStore.__workbotMemory ??= createMemoryRepository();
  return globalStore.__workbotMemory;
}

function repository(): RequestRepository {
  globalStore.__workbotRepository ??= chooseRepository(
    config,
    (credentials) =>
      new Redis({ ...credentials, automaticDeserialization: false }),
    memory(),
  );
  return globalStore.__workbotRepository;
}

export type CreateRequestResult =
  { ok: true; request: WorkRequest } | { ok: false; error: z.ZodError };

export async function createRequest(
  input: unknown,
): Promise<CreateRequestResult> {
  const parsed = RequestInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error };

  const request: WorkRequest = Object.freeze({
    ...parsed.data,
    id: crypto.randomUUID(),
    status: "open",
    createdAt: new Date().toISOString(),
  });
  await repository().add(request);
  return { ok: true, request };
}

export type UpdateStatusResult =
  | { ok: true; request: WorkRequest }
  | { ok: false; reason: "invalid_status" | "not_found" | "conflict" }
  | { ok: false; reason: "invalid_transition"; from: Status; to: Status };

const MAX_UPDATE_ATTEMPTS = 3;

/** Moves a request to a new status, if the transition rule allows it. */
export async function updateRequestStatus(
  id: string,
  status: unknown,
): Promise<UpdateStatusResult> {
  const parsed = StatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, reason: "invalid_status" };
  const to = parsed.data;

  // Compare-and-swap with a few retries: if another change lands between the
  // read and the write, re-read and check the transition rule again.
  for (let attempt = 0; attempt < MAX_UPDATE_ATTEMPTS; attempt++) {
    const current = await repository().get(id);
    if (!current) return { ok: false, reason: "not_found" };
    if (!canTransition(current.status, to)) {
      return {
        ok: false,
        reason: "invalid_transition",
        from: current.status,
        to,
      };
    }
    const request: WorkRequest = Object.freeze({ ...current, status: to });
    if (await repository().replace(current, request)) {
      return { ok: true, request };
    }
  }
  return { ok: false, reason: "conflict" };
}

/** Every request, newest first. */
export async function listRequests(): Promise<WorkRequest[]> {
  return repository().all();
}

/** One request by id, or null when no request has that id. */
export async function getRequest(id: string): Promise<WorkRequest | null> {
  return repository().get(id);
}

/** Empties the in-memory store. For tests only. */
export function resetRequests(): void {
  memory().clear();
}
