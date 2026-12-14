import { z } from "zod";
import {
  STATUSES,
  TEAMS,
  type Status,
  type Team,
  type WorkRequest,
} from "./schema";

export const REQUESTS_PATH = "/requests";

/** Longer searches are ignored; no title or useful phrase gets near this. */
export const MAX_QUERY_LENGTH = 200;

const QuerySchema = z
  .string()
  .trim()
  .min(1)
  .max(MAX_QUERY_LENGTH)
  .optional()
  .catch(undefined);

/**
 * The list's query string. An unknown, missing or repeated value means no
 * filter for that field, so a bad link shows the whole list instead of failing.
 */
export const RequestFiltersSchema = z.object({
  team: z.enum(TEAMS).optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
  q: QuerySchema,
});

export type RequestFilters = Readonly<{
  team?: Team;
  status?: Status;
  /** Text to find in the title or details, case-insensitively. */
  q?: string;
}>;

type SearchParamsRecord = Readonly<
  Record<string, string | readonly string[] | undefined>
>;

export function parseRequestFilters(
  input: URLSearchParams | SearchParamsRecord,
): RequestFilters {
  const raw =
    input instanceof URLSearchParams
      ? {
          // getAll keeps repeated values, which the schema then ignores.
          team: queryValue(input.getAll("team")),
          status: queryValue(input.getAll("status")),
          q: queryValue(input.getAll("q")),
        }
      : input;
  const { team, status, q } = RequestFiltersSchema.parse(raw);

  return {
    ...(team ? { team } : {}),
    ...(status ? { status } : {}),
    ...(q ? { q } : {}),
  };
}

function queryValue(values: string[]): string | string[] | undefined {
  return values.length > 1 ? values : values[0];
}

/** The requests that match every filter set, in the order given. */
export function filterRequests(
  requests: readonly WorkRequest[],
  filters: RequestFilters,
): WorkRequest[] {
  const needle = filters.q?.toLowerCase();
  return requests.filter(
    (request) =>
      (!filters.team || request.team === filters.team) &&
      (!filters.status || request.status === filters.status) &&
      (!needle || containsText(request, needle)),
  );
}

function containsText(request: WorkRequest, needle: string): boolean {
  return (
    request.title.toLowerCase().includes(needle) ||
    request.details.toLowerCase().includes(needle)
  );
}

/** The address of the list with these filters, e.g. /requests?team=support. */
export function filterHref(filters: RequestFilters): string {
  const params = new URLSearchParams();
  if (filters.team) params.set("team", filters.team);
  if (filters.status) params.set("status", filters.status);
  if (filters.q) params.set("q", filters.q);

  const query = params.toString();
  return query ? `${REQUESTS_PATH}?${query}` : REQUESTS_PATH;
}
