import { z } from "zod";
import {
  STATUSES,
  TEAMS,
  type Status,
  type Team,
  type WorkRequest,
} from "./schema";

export const REQUESTS_PATH = "/requests";

/**
 * The list's query string. An unknown, missing or repeated value means no
 * filter for that field, so a bad link shows the whole list instead of failing.
 */
export const RequestFiltersSchema = z.object({
  team: z.enum(TEAMS).optional().catch(undefined),
  status: z.enum(STATUSES).optional().catch(undefined),
});

export type RequestFilters = Readonly<{ team?: Team; status?: Status }>;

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
        }
      : input;
  const { team, status } = RequestFiltersSchema.parse(raw);

  return {
    ...(team ? { team } : {}),
    ...(status ? { status } : {}),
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
  return requests.filter(
    (request) =>
      (!filters.team || request.team === filters.team) &&
      (!filters.status || request.status === filters.status),
  );
}

/** The address of the list with these filters, e.g. /requests?team=support. */
export function filterHref(filters: RequestFilters): string {
  const params = new URLSearchParams();
  if (filters.team) params.set("team", filters.team);
  if (filters.status) params.set("status", filters.status);

  const query = params.toString();
  return query ? `${REQUESTS_PATH}?${query}` : REQUESTS_PATH;
}
