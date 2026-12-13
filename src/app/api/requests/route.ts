import { connection } from "next/server";
import { createRequest, listRequests } from "@/lib/requests/store";
import type { z } from "zod";
import type { ErrorResponse, GetResponse, PostResponse } from "./types";

function toIssues(error: z.ZodError): ErrorResponse["issues"] {
  return error.issues.map(({ code, message, path }) => ({
    code,
    message,
    path: path.filter((key) => typeof key !== "symbol"),
  }));
}

export async function GET() {
  // The store changes at runtime, so answer from the running server.
  await connection();
  const body: GetResponse = { requests: await listRequests() };
  return Response.json(body);
}

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    const body: ErrorResponse = {
      error: "Invalid request",
      issues: [
        { code: "invalid_json", message: "Body must be valid JSON", path: [] },
      ],
    };
    return Response.json(body, { status: 400 });
  }

  const result = await createRequest(input);
  if (!result.ok) {
    const body: ErrorResponse = {
      error: "Invalid request",
      issues: toIssues(result.error),
    };
    return Response.json(body, { status: 400 });
  }

  const body: PostResponse = result.request;
  return Response.json(body, { status: 201 });
}
