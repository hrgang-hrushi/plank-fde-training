import { RequestSchema, type WorkRequest } from "./schema";

/** Where requests are kept. Every method returns requests newest first. */
export interface RequestRepository {
  add(request: WorkRequest): Promise<void>;
  all(): Promise<WorkRequest[]>;
  /** The request with this id, or null when there is none. */
  get(id: string): Promise<WorkRequest | null>;
  /** Replaces the stored request with the same id. Throws if there is none. */
  update(request: WorkRequest): Promise<void>;
}

function notFound(id: string): Error {
  return new Error(`Request ${id} not found`);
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
      return requests.find((stored) => stored.id === id) ?? null;
    },
    async update(request) {
      if (!requests.some((stored) => stored.id === request.id)) {
        throw notFound(request.id);
      }
      const replacement = Object.freeze({ ...request });
      requests = requests.map((stored) =>
        stored.id === request.id ? replacement : stored,
      );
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
  zrem(key: string, member: string): Promise<number>;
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
  async function rows(): Promise<{ raw: string; request: WorkRequest }[]> {
    const members = await redis.zrange(key, 0, -1, { rev: true });
    return members.map((raw) => ({
      raw,
      request: toStoredRequest(JSON.parse(raw)),
    }));
  }

  async function add(request: WorkRequest): Promise<void> {
    await redis.zadd(key, {
      score: Date.parse(request.createdAt),
      member: JSON.stringify(request),
    });
  }

  return {
    add,
    async all() {
      return (await rows()).map(({ request }) => request);
    },
    // Members are whole JSON records, so there is no id index to look up:
    // scan the set. Fine at this scale; add an id → record hash if it grows.
    async get(id) {
      return (
        (await rows()).find(({ request }) => request.id === id)?.request ?? null
      );
    },
    // Members are whole JSON documents, so an update writes the new member
    // and removes the old one. Writing first means a failure in between
    // leaves a duplicate rather than losing the request.
    async update(request) {
      const old = (await rows()).find((row) => row.request.id === request.id);
      if (!old) throw notFound(request.id);
      const replacement = JSON.stringify(request);
      if (replacement === old.raw) return;
      await add(request);
      await redis.zrem(key, old.raw);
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
