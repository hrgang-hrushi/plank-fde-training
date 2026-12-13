import { Redis } from "@upstash/redis";
import type { z } from "zod";
import { config } from "@/lib/config";
import {
  chooseRepository,
  createMemoryRepository,
  type RequestRepository,
} from "./repository";
import { RequestInputSchema, type WorkRequest } from "./schema";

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

/** Every request, newest first. */
export async function listRequests(): Promise<WorkRequest[]> {
  return repository().all();
}

/** Empties the in-memory store. For tests only. */
export function resetRequests(): void {
  memory().clear();
}
