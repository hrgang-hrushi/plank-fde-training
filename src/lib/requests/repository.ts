import { RequestSchema, type WorkRequest } from "./schema";

/** Where requests are kept. Every method returns requests newest first. */
export interface RequestRepository {
  add(request: WorkRequest): Promise<void>;
  all(): Promise<WorkRequest[]>;
  /** The request with this id, or null when there is none. */
  get(id: string): Promise<WorkRequest | null>;
  /**
   * Compare-and-swap: replaces `previous` with `next` only if the stored
   * request still equals `previous`. Returns false when it changed since it
   * was read, or is not stored, so the caller can re-read and decide again.
   */
  replace(previous: WorkRequest, next: WorkRequest): Promise<boolean>;
}

/** Field-by-field equality, independent of key order. */
function sameRequest(a: WorkRequest, b: WorkRequest): boolean {
  const canonical = (request: WorkRequest) =>
    JSON.stringify(
      Object.entries(request).sort(([x], [y]) => (x < y ? -1 : 1)),
    );
  return canonical(a) === canonical(b);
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
    async replace(previous, next) {
      const stored = requests.find((request) => request.id === previous.id);
      if (!stored || !sameRequest(stored, previous)) return false;
      const replacement = Object.freeze({ ...next });
      requests = requests.map((request) =>
        request === stored ? replacement : request,
      );
      return true;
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
  eval(script: string, keys: string[], args: string[]): Promise<unknown>;
  zrange(
    key: string,
    min: number,
    max: number,
    options: { rev: true },
  ): Promise<string[]>;
};

/** Atomically swaps ARGV[1] for ARGV[3] (score ARGV[2]); 1 if it swapped. */
export const REPLACE_SCRIPT = `
if redis.call("ZREM", KEYS[1], ARGV[1]) == 1 then
  redis.call("ZADD", KEYS[1], ARGV[2], ARGV[3])
  return 1
end
return 0
`;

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
    // Members are whole JSON documents. The swap runs as one Redis script,
    // so it removes the exact member that was read and adds its replacement
    // atomically, or does nothing if another change got there first.
    async replace(previous, next) {
      const old = (await rows()).find((row) => row.request.id === previous.id);
      if (!old || !sameRequest(old.request, previous)) return false;
      const swapped = await redis.eval(
        REPLACE_SCRIPT,
        [key],
        [old.raw, String(Date.parse(next.createdAt)), JSON.stringify(next)],
      );
      return Number(swapped) === 1;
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
