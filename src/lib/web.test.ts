import { expect, test, vi } from "vitest";
import { readPage } from "./web";

test("page reader refuses local addresses and never fetches them", async () => {
  const fetcher = vi.fn<typeof fetch>();
  await expect(readPage("http://127.0.0.1/private", fetcher)).rejects.toThrow(
    /Private/,
  );
  expect(fetcher).not.toHaveBeenCalled();
});

test("page reader enforces its byte cap even without a content length", async () => {
  const fetcher = vi.fn<typeof fetch>(
    async () =>
      new Response("x".repeat(100_001), {
        headers: { "content-type": "text/plain" },
      }),
  );
  await expect(readPage("https://8.8.8.8", fetcher)).rejects.toThrow(/100 KB/);
});
