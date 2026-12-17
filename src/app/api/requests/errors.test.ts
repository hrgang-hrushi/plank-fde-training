import { expect, test } from "vitest";
import { readJson } from "./errors";
test("bounds streamed bytes even without a declared size", async () => {
  for (const [text, max, ok] of [
    ['"é"', 4, true],
    ['"é"', 3, false],
  ] as const) {
    const result = await readJson(
      new Request("http://localhost", { method: "POST", body: text }),
      max,
    );
    expect(result.ok).toBe(ok);
    if (!result.ok)
      expect(await result.response.json()).toMatchObject({
        issues: [{ code: "too_big" }],
      });
  }
});
