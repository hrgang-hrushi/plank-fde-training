import { test, expect, vi } from "vitest";
import { listDocuments } from "@/lib/documents";
import { POST } from "./route";
import { Filed, Invalid } from "./types";
vi.mock("next/server", () => ({ connection: async () => {} }));
const submit = (body: unknown) =>
  POST(
    new Request("https://example.test/api/documents", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  );
test("files invoices with line items", async () => {
  const res = await submit({ text: "Invoice: 123\nLine: Pen | 5" });
  expect(res.status).toBe(201);
  const { request } = Filed.parse(await res.json());
  expect(request.team).toBe("finance");
  expect((await listDocuments(request.id))[0].record.data).toMatchObject({
    lines: [{ description: "Pen", amount: 5 }],
  });
});
test.each([{ text: " " }, { url: "http://127.0.0.1" }])(
  "rejects invalid sources",
  async (body) => {
    const res = await submit(body);
    expect(res.status).toBe(400);
    Invalid.parse(await res.json());
  },
);
