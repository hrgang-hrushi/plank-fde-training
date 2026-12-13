import { RequestSchema, type WorkRequest } from "./schema";

/** Where requests are kept. Every method returns requests newest first. */
export interface RequestRepository {
  add(request: WorkRequest): Promise<void>;
  all(): Promise<WorkRequest[]>;
  /** The request with this id, or null when there is none. */
  get(id: string): Promise<WorkRequest | null>;
}

function findById(
  requests: readonly WorkRequest[],
  id: string,
): WorkRequest | null {
  return requests.find((request) => request.id === id) ?? null;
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
    async get(id) {
      return findById(requests, id);
    },
    clear() {
      requests = [];
    },
  };
}

/** The subset of the Upstash Redis client this repository uses. */
export type RedisSortedSetClient = {
  zadd(
    key: string,
    scoreMember: { score: number; member: string },
  ): Promise<number | null>;
  zrange(
    key: string,
    min: number,
    max: number,
    options: { rev: true },
  ): Promise<string[]>;
};

/** One key per environment, so preview deployments never touch production data. */
export function redisKey(environment: string): string {
  return `workbot:${environment}:requests`;
}

/**
 * Keeps requests in one Redis sorted set, scored by creation time. Writing the
 * same request twice (e.g. a retried command) stores it once, and reads come
 * back newest first whatever order the writes arrived in.
 */
export function createRedisRepository(
  redis: RedisSortedSetClient,
  key: string,
): RequestRepository {
  return {
    async add(request) {
      await redis.zadd(key, {
        score: Date.parse(request.createdAt),
        member: JSON.stringify(request),
      });
    },
    all,
    // Members are whole JSON records, so there is no id index to look up:
    // scan the set. Fine at this scale; add an id → record hash if it grows.
    async get(id) {
      return findById(await all(), id);
    },
  };

  async function all(): Promise<WorkRequest[]> {
    const rows = await redis.zrange(key, 0, -1, { rev: true });
    return rows.map((row) => toStoredRequest(JSON.parse(row)));
  }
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
  }) => RedisSortedSetClient,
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
