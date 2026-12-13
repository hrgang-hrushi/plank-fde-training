import { STATUSES, type Status } from "./schema";

const CLOSED: readonly Status[] = ["done", "cancelled"];

/**
 * Whether a request may go from one status to another. A closed request
 * (done or cancelled) cannot be reopened. Keeping the same status is allowed,
 * so a repeated update is harmless.
 */
export function canTransition(from: Status, to: Status): boolean {
  return !(CLOSED.includes(from) && to === "open");
}

/** The statuses a request can move to from its current one, in display order. */
export function nextStatuses(from: Status): Status[] {
  return STATUSES.filter((to) => to !== from && canTransition(from, to));
}
