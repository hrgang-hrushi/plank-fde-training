import { connection } from "next/server";
import { filterRequests, parseRequestFilters } from "@/lib/requests/filters";
import { createRequest, listRequests } from "@/lib/requests/store";
import { errorResponse, readJson, toIssues } from "./errors";
import type { GetResponse, PostResponse } from "./types";

export async function GET(request: Request) {
  // The store changes at runtime, so answer from the running server.
  await connection();
  const filters = parseRequestFilters(new URL(request.url).searchParams);
  const body: GetResponse = {
    requests: filterRequests(await listRequests(), filters),
  };
  return Response.json(body);
}

export async function POST(request: Request) {
  const input = await readJson(request);
  if (!input.ok) return input.response;

  const result = await createRequest(input.value);
  if (!result.ok) {
    return errorResponse(400, "Invalid request", toIssues(result.error));
  }

  const body: PostResponse = result.request;
  return Response.json(body, { status: 201 });
}
