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

/** One list per environment, so preview deployments never touch production data. */
export function redisKey(environment: string): string {
  return `workbot:${environment}:requests`;
}

/** Keeps requests in one Redis list, newest at the head. */
export function createRedisRepository(
  redis: RedisListClient,
  key: string,
): RequestRepository {
  return {
    async add(request) {
      await redis.lpush(key, JSON.stringify(request));
    },
    async all() {
      const rows = await redis.lrange(key, 0, -1);
      return rows.map((row) => toStoredRequest(JSON.parse(row)));
    },
  };
}

export type RepositoryOptions = {
  redis: { url: string; token: string } | null;
  environment: string;
  isVercel: boolean;
};

/**
 * Redis when configured. Process memory only off Vercel: on Vercel each
 * function has its own memory, so a missing Redis config is an error.
 */
export function chooseRepository(
  options: RepositoryOptions,
  makeRedisClient: (credentials: {
    url: string;
    token: string;
  }) => RedisListClient,
  memory: RequestRepository,
): RequestRepository {
  if (options.redis) {
    return createRedisRepository(
      makeRedisClient(options.redis),
      redisKey(options.environment),
    );
  }
  if (options.isVercel) {
    throw new Error(
      "Redis is not configured: set KV_REST_API_URL and KV_REST_API_TOKEN for this Vercel environment.",
    );
  }
  return memory;
}
