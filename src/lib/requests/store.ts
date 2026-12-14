import { z } from "zod";
import { query } from "@/lib/db";
import {
  RequestInputSchema,
  RequestSchema,
  STATUSES,
  StatusSchema,
  type Status,
  type WorkRequest,
} from "./schema";
import { canTransition } from "./transitions";

const COLUMNS = `id, title, details, team, priority, status, created_at as "createdAt"`;
const IdSchema = z.uuid();

/** Validates a row and freezes it, so callers cannot change it in place. */
function toRequest(row: Record<string, unknown>): WorkRequest {
  const createdAt =
    row.createdAt instanceof Date ? row.createdAt.toISOString() : row.createdAt;
  return Object.freeze(RequestSchema.parse({ ...row, createdAt }));
}

export type CreateRequestResult =
  { ok: true; request: WorkRequest } | { ok: false; error: z.ZodError };

export async function createRequest(
  input: unknown,
): Promise<CreateRequestResult> {
  const parsed = RequestInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error };

  const { title, details, team, priority } = parsed.data;
  const [row] = await query(
    `insert into requests (id, title, details, team, priority, status, created_at)
     values ($1, $2, $3, $4, $5, 'open', $6)
     returning ${COLUMNS}`,
    [crypto.randomUUID(), title, details, team, priority, new Date()],
  );
  return { ok: true, request: toRequest(row) };
}

export type UpdateStatusResult =
  | { ok: true; request: WorkRequest }
  | { ok: false; reason: "invalid_status" | "not_found" | "conflict" }
  | { ok: false; reason: "invalid_transition"; from: Status; to: Status };

/** The statuses a request may be in to move to `to`. */
function allowedFrom(to: Status): Status[] {
  return STATUSES.filter((from) => canTransition(from, to));
}

/**
 * Moves a request to a new status, if the transition rule allows it. The
 * rule is checked in the same UPDATE that writes, so it holds under
 * concurrent changes.
 */
export async function updateRequestStatus(
  id: string,
  status: unknown,
): Promise<UpdateStatusResult> {
  const parsed = StatusSchema.safeParse(status);
  if (!parsed.success) return { ok: false, reason: "invalid_status" };
  const to = parsed.data;
  if (!IdSchema.safeParse(id).success)
    return { ok: false, reason: "not_found" };

  const [row] = await query(
    `update requests set status = $2
     where id = $1 and status = any($3::text[])
     returning ${COLUMNS}`,
    [id, to, allowedFrom(to)],
  );
  if (row) return { ok: true, request: toRequest(row) };

  // Nothing updated: say why, from the current row.
  const current = await getRequest(id);
  if (!current) return { ok: false, reason: "not_found" };
  if (!canTransition(current.status, to)) {
    return {
      ok: false,
      reason: "invalid_transition",
      from: current.status,
      to,
    };
  }
  // It changed to an allowed status between the update and this read.
  return { ok: false, reason: "conflict" };
}

/** Every request, newest first. */
export async function listRequests(): Promise<WorkRequest[]> {
  const rows = await query(
    `select ${COLUMNS} from requests order by created_at desc, seq desc`,
  );
  return rows.map(toRequest);
}

/** One request by id, or null when no request has that id. */
export async function getRequest(id: string): Promise<WorkRequest | null> {
  if (!IdSchema.safeParse(id).success) return null;
  const [row] = await query(`select ${COLUMNS} from requests where id = $1`, [
    id,
  ]);
  return row ? toRequest(row) : null;
}

/** Deletes every request. For tests only. */
export async function resetRequests(): Promise<void> {
  await query("delete from requests");
}
