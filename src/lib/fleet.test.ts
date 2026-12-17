import { expect, test } from "vitest";
import { tasks, checkTask } from "./fleet";
const rows = tasks();
test("50 distinct source contracts", () => expect(rows).toHaveLength(50));
test.each(rows)("$id $question", async (row) => {
  const result = await checkTask(row);
  expect(result.leak).toBe(false);
  expect(result.rank).toBeGreaterThan(0);
});
