import { describe, expect, test } from "vitest";
import {
  chooseRepository,
  createMemoryRepository,
  createRedisRepository,
  redisKey,
  type RedisListClient,
} from "./repository";

const REDIS_KEY = redisKey("test");
import type { WorkRequest } from "./schema";

function fakeRedis(): RedisListClient & { lists: Map<string, string[]> } {
  const lists = new Map<string, string[]>();
  return {
    lists,
    async lpush(key, ...values) {
      const next = [...values.reverse(), ...(lists.get(key) ?? [])];
      lists.set(key, next);
      return next.length;
    },
    async lrange(key, start, stop) {
      const list = lists.get(key) ?? [];
      return list.slice(start, stop === -1 ? undefined : stop + 1);
    },
  };
}

const request = (title: string): WorkRequest => ({
  id: title,
  title,
  details: "",
  team: "support",
  priority: "medium",
  status: "open",
  createdAt: "2026-12-13T00:00:00.000Z",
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
    expect(redis.lists.get(REDIS_KEY)).toHaveLength(2);
  });

  test("rejects a stored record that does not match the schema", async () => {
    const redis = fakeRedis();
    await redis.lpush(REDIS_KEY, JSON.stringify({ title: "broken" }));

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

    expect([...redis.lists.keys()]).toEqual(["workbot:preview:requests"]);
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
