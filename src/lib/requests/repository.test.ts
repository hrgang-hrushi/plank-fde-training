import { describe, expect, test } from "vitest";
import {
  chooseRepository,
  createMemoryRepository,
  createRedisRepository,
  redisKey,
  type RedisSortedSetClient,
} from "./repository";

const REDIS_KEY = redisKey("test");
import type { WorkRequest } from "./schema";

function fakeRedis(): RedisSortedSetClient & {
  sets: Map<string, Map<string, number>>;
} {
  const sets = new Map<string, Map<string, number>>();
  return {
    sets,
    async zadd(key, { score, member }) {
      const set = new Map(sets.get(key));
      const isNew = !set.has(member);
      set.set(member, score);
      sets.set(key, set);
      return isNew ? 1 : 0;
    },
    // Emulates REPLACE_SCRIPT: swap the old member for the new one, atomically.
    async eval(_script, [key], [oldMember, score, newMember]) {
      const set = new Map(sets.get(key));
      if (!set.delete(oldMember)) return 0;
      set.set(newMember, Number(score));
      sets.set(key, set);
      return 1;
    },
    async zrange(key) {
      return [...(sets.get(key) ?? new Map<string, number>())]
        .sort(([a, x], [b, y]) => y - x || b.localeCompare(a))
        .map(([member]) => member);
    },
  };
}

let clock = 0;
const request = (title: string): WorkRequest => ({
  id: title,
  title,
  details: "",
  team: "support",
  priority: "medium",
  status: "open",
  createdAt: new Date(Date.UTC(2026, 11, 13, 0, 0, ++clock)).toISOString(),
});

describe("createRedisRepository", () => {
  test("stores requests as JSON and returns them newest first", async () => {
    const redis = fakeRedis();
    const repository = createRedisRepository(redis, REDIS_KEY);

    await repository.add(request("First"));
    await repository.add(request("Second"));

    expect((await repository.all()).map((r) => r.title)).toEqual([
      "Second",
      "First",
    ]);
    expect(redis.sets.get(REDIS_KEY)?.size).toBe(2);
  });

  test("stores a request once when the same write is repeated", async () => {
    const redis = fakeRedis();
    const repository = createRedisRepository(redis, REDIS_KEY);
    const once = request("Retried");

    await repository.add(once);
    await repository.add(once);

    expect(await repository.all()).toHaveLength(1);
  });

  test("orders by creation time, not by write order", async () => {
    const repository = createRedisRepository(fakeRedis(), REDIS_KEY);
    const older = request("Older");
    const newer = request("Newer");

    await repository.add(newer);
    await repository.add(older);

    expect((await repository.all()).map((r) => r.title)).toEqual([
      "Newer",
      "Older",
    ]);
  });

  test("rejects a stored record that does not match the schema", async () => {
    const redis = fakeRedis();
    await redis.zadd(REDIS_KEY, {
      score: 1,
      member: JSON.stringify({ title: "broken" }),
    });

    await expect(
      createRedisRepository(redis, REDIS_KEY).all(),
    ).rejects.toThrow();
  });

  test("returns frozen requests", async () => {
    const repository = createRedisRepository(fakeRedis(), REDIS_KEY);
    await repository.add(request("First"));

    const [stored] = await repository.all();

    expect(Object.isFrozen(stored)).toBe(true);
  });
});

describe("get", () => {
  const implementations = [
    ["memory", () => createMemoryRepository()],
    ["redis", () => createRedisRepository(fakeRedis(), REDIS_KEY)],
  ] as const;

  test.each(implementations)(
    "%s returns the request with that id, frozen",
    async (_, make) => {
      const repository = make();
      await repository.add(request("Wanted"));
      await repository.add(request("Other"));

      const found = await repository.get("Wanted");

      expect(found?.title).toBe("Wanted");
      expect(Object.isFrozen(found)).toBe(true);
    },
  );

  test.each(implementations)(
    "%s returns null for an unknown id",
    async (_, make) => {
      const repository = make();
      await repository.add(request("Known"));

      expect(await repository.get("missing")).toBeNull();
    },
  );
});

describe.each([
  ["memory", () => createMemoryRepository()],
  ["redis", () => createRedisRepository(fakeRedis(), REDIS_KEY)],
] as const)("%s repository: get and update", (_name, make) => {
  test("finds a stored request by id", async () => {
    const repository = make();
    await repository.add(request("Wanted"));
    await repository.add(request("Other"));

    expect((await repository.get("Wanted"))?.title).toBe("Wanted");
    expect(await repository.get("missing")).toBeNull();
  });

  test("replaces a request in place, keeping one copy and the order", async () => {
    const repository = make();
    const first = request("First");
    await repository.add(first);
    await repository.add(request("Second"));

    const replaced = await repository.replace(first, {
      ...first,
      status: "done",
    });

    expect(replaced).toBe(true);
    const all = await repository.all();
    expect(all.map((r) => [r.title, r.status])).toEqual([
      ["Second", "open"],
      ["First", "done"],
    ]);
    expect(Object.isFrozen(await repository.get("First"))).toBe(true);
  });

  test("refuses to replace a request that changed since it was read", async () => {
    const repository = make();
    const original = request("Raced");
    await repository.add(original);
    await repository.replace(original, { ...original, status: "in_progress" });

    const stale = await repository.replace(original, {
      ...original,
      status: "cancelled",
    });

    expect(stale).toBe(false);
    expect((await repository.all()).map((r) => r.status)).toEqual([
      "in_progress",
    ]);
  });

  test("refuses to replace a request that is not stored", async () => {
    const ghost = request("Ghost");

    expect(await make().replace(ghost, { ...ghost, status: "done" })).toBe(
      false,
    );
  });
});

describe("chooseRepository", () => {
  const credentials = { url: "https://redis.example", token: "t" };

  test("uses Redis with an environment-specific key when configured", async () => {
    const redis = fakeRedis();
    const repository = chooseRepository(
      { redis: credentials, environment: "preview", isVercel: true },
      () => redis,
      createMemoryRepository(),
    );

    await repository.add(request("Preview only"));

    expect([...redis.sets.keys()]).toEqual(["workbot:preview:requests"]);
  });

  test("falls back to memory off Vercel", () => {
    const memory = createMemoryRepository();

    expect(
      chooseRepository(
        { redis: null, environment: "development", isVercel: false },
        () => fakeRedis(),
        memory,
      ),
    ).toBe(memory);
  });

  test("throws on Vercel when Redis is not configured", () => {
    expect(() =>
      chooseRepository(
        { redis: null, environment: "production", isVercel: true },
        () => fakeRedis(),
        createMemoryRepository(),
      ),
    ).toThrow(/Redis is not configured/);
  });
});
