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
): Promise<{ ok: true; value: unknown } | { ok: false; response: Response }> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return {
      ok: false,
      response: errorResponse(400, "Invalid request", [
        { code: "invalid_json", message: "Body must be valid JSON", path: [] },
      ]),
    };
  }
}
