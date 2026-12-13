import { STATUSES, type Status, type WorkRequest } from "./schema";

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
