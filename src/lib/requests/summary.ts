import {
  STATUSES,
  TEAMS,
  type Status,
  type Team,
  type WorkRequest,
} from "./schema";

export const LATEST_LIMIT = 5;

export type RequestSummary = {
  counts: Record<Status, number>;
  latest: WorkRequest[];
};

/** Counts per status, and the latest requests. Expects requests newest first. */
export function summarizeRequests(
  requests: readonly WorkRequest[],
): RequestSummary {
  const counts = Object.fromEntries(
    STATUSES.map((status) => [
      status,
      requests.filter((request) => request.status === status).length,
    ]),
  ) as Record<Status, number>;

  return { counts, latest: requests.slice(0, LATEST_LIMIT) };
}

export type TeamCount = Readonly<{ team: Team; count: number }>;

/** Open requests per team, every team included (zero if none), in schema order. */
export function openRequestsPerTeam(
  requests: readonly WorkRequest[],
): TeamCount[] {
  return TEAMS.map((team) => ({
    team,
    count: requests.filter(
      (request) => request.team === team && request.status === "open",
    ).length,
  }));
}
