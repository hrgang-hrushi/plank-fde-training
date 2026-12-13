import { describe, expect, test } from "vitest";
import {
  REDIS_KEY,
  createRedisRepository,
  type RedisListClient,
} from "./repository";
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
    const repository = createRedisRepository(redis);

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

    await expect(createRedisRepository(redis).all()).rejects.toThrow();
  });

  test("returns frozen requests", async () => {
    const repository = createRedisRepository(fakeRedis());
    await repository.add(request("First"));

    const [stored] = await repository.all();

    expect(Object.isFrozen(stored)).toBe(true);
  });
});
