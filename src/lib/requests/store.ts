import { Redis } from "@upstash/redis";
import type { z } from "zod";
import { config } from "@/lib/config";
import {
  createMemoryRepository,
  createRedisRepository,
  type RequestRepository,
} from "./repository";
import { RequestInputSchema, type WorkRequest } from "./schema";

// Redis when it is configured (on Vercel), otherwise process memory, shared
// through globalThis so it survives hot reloads in development.
const memory = createMemoryRepository();
const globalStore = globalThis as typeof globalThis & {
  __workbotRepository?: RequestRepository;
};

function repository(): RequestRepository {
  globalStore.__workbotRepository ??= config.redis
    ? createRedisRepository(
        new Redis({ ...config.redis, automaticDeserialization: false }),
      )
    : memory;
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
  memory.clear();
}
