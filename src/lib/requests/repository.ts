import { RequestSchema, type WorkRequest } from "./schema";

/** Where requests are kept. Every method returns requests newest first. */
export interface RequestRepository {
  add(request: WorkRequest): Promise<void>;
  all(): Promise<WorkRequest[]>;
}

/** Validates a stored record and freezes it, so callers cannot change it in place. */
export function toStoredRequest(value: unknown): WorkRequest {
  return Object.freeze(RequestSchema.parse(value));
}

/** Keeps requests in process memory. For local development and tests. */
export function createMemoryRepository(): RequestRepository & {
  clear(): void;
} {
  let requests: readonly WorkRequest[] = [];
  return {
    async add(request) {
      requests = [Object.freeze({ ...request }), ...requests];
    },
    async all() {
      return [...requests];
    },
    clear() {
      requests = [];
    },
  };
}

/** The subset of the Upstash Redis client this repository uses. */
export type RedisListClient = {
  lpush(key: string, ...values: string[]): Promise<number>;
  lrange(key: string, start: number, stop: number): Promise<string[]>;
};

export const REDIS_KEY = "workbot:requests";

/** Keeps requests in one Redis list, newest at the head. */
export function createRedisRepository(
  redis: RedisListClient,
): RequestRepository {
  return {
    async add(request) {
      await redis.lpush(REDIS_KEY, JSON.stringify(request));
    },
    async all() {
      const rows = await redis.lrange(REDIS_KEY, 0, -1);
      return rows.map((row) => toStoredRequest(JSON.parse(row)));
    },
  };
}
