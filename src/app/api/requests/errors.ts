import type { z } from "zod";
import type { ErrorResponse } from "./types";

export function toIssues(error: z.ZodError): ErrorResponse["issues"] {
  return error.issues.map(({ code, message, path }) => ({
    code,
    message,
    path: path.filter((key) => typeof key !== "symbol"),
  }));
}

export function errorResponse(
  status: number,
  error: string,
  issues?: ErrorResponse["issues"],
): Response {
  const body: ErrorResponse = issues ? { error, issues } : { error };
  return Response.json(body, { status });
}

/** The parsed JSON body, or a 400 response when it is not valid JSON. */
export async function readJson(
  request: Request,
  maxBytes?: number,
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  try {
    if (maxBytes === undefined)
      return { ok: true, value: await request.json() };
    const tooBig = () => ({
      ok: false as const,
      response: errorResponse(400, "Invalid request", [
        { code: "too_big", message: "Body is too large", path: [] },
      ]),
    });
    if (Number(request.headers.get("content-length")) > maxBytes)
      return tooBig();
    const reader = request.body?.getReader();
    if (!reader) throw new Error("Missing body");
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let size = 0;
    let body = "";
    try {
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        size += chunk.value.byteLength;
        if (size > maxBytes) {
          void reader.cancel().catch(() => {});
          return tooBig();
        }
        body += decoder.decode(chunk.value, { stream: true });
      }
      return { ok: true, value: JSON.parse(body + decoder.decode()) };
    } finally {
      reader.releaseLock();
    }
  } catch {
    return {
      ok: false,
      response: errorResponse(400, "Invalid request", [
        { code: "invalid_json", message: "Body must be valid JSON", path: [] },
      ]),
    };
  }
}
