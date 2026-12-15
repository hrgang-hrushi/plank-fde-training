import { connection } from "next/server";
import type { Spec } from "@json-render/core";
import { pagePatches, generatePage } from "@/lib/generate-page";
import { requestSummary } from "@/lib/requests";
import { errorResponse, toIssues } from "@/app/api/requests/errors";
import { GenerateBody } from "./types";

export async function POST(request: Request): Promise<Response> {
  if (Number(request.headers.get("content-length")) > 100_000)
    return errorResponse(400, "Invalid request", [
      { code: "too_big", message: "Body is too large", path: [] },
    ]);
  let input: unknown;
  try {
    const raw = await request.text();
    if (raw.length > 100_000)
      return errorResponse(400, "Invalid request", [
        { code: "too_big", message: "Body is too large", path: [] },
      ]);
    input = JSON.parse(raw);
  } catch {
    return errorResponse(400, "Invalid request", [
      { code: "invalid_json", message: "Body must be valid JSON", path: [] },
    ]);
  }
  const parsed = GenerateBody.safeParse(input);
  if (!parsed.success)
    return errorResponse(400, "Invalid request", toIssues(parsed.error));
  await connection();
  const summary = await requestSummary();
  const previous = parsed.data.currentSpec as Spec | undefined;
  const spec = generatePage(parsed.data.prompt, summary, previous);
  const patches = pagePatches(spec, previous);
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      for (const patch of patches) {
        controller.enqueue(encoder.encode(`${JSON.stringify(patch)}\n`));
        // Let the browser paint partial pages between patches.
        await new Promise((resolve) => setTimeout(resolve, 35));
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
