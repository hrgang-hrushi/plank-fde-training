import { z } from "zod";
import { query } from "@/lib/db";
import {
  PRIORITIES,
  STATUSES,
  TEAMS,
  RequestSchema,
} from "@/lib/requests/schema";

const SummaryRow = z.object({
  total: z.number(),
  byStatus: z.record(z.string(), z.number()),
  byTeam: z.record(z.string(), z.number()),
  byPriority: z.record(z.string(), z.number()),
  latest: z.array(RequestSchema),
});

/** One database round-trip for counts and the ten newest requests. */
export async function requestSummary() {
  const [row] = await query(`
    with status_counts as (
      select status, count(*)::int as n from requests group by status
    ), team_counts as (
      select team, count(*)::int as n from requests group by team
    ), priority_counts as (
      select priority, count(*)::int as n from requests group by priority
    ), latest as (
      select id, title, details, team, priority, status, assignee,
             to_char(created_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as "createdAt"
      from requests order by created_at desc, seq desc limit 10
    )
    select
      (select count(*)::int from requests) as total,
      (select coalesce(json_object_agg(status, n), '{}'::json) from status_counts) as "byStatus",
      (select coalesce(json_object_agg(team, n), '{}'::json) from team_counts) as "byTeam",
      (select coalesce(json_object_agg(priority, n), '{}'::json) from priority_counts) as "byPriority",
      (select coalesce(json_agg(row_to_json(latest)), '[]'::json) from latest) as latest
  `);
  const parsed = SummaryRow.parse(row);
  return {
    total: parsed.total,
    byStatus: Object.fromEntries(
      STATUSES.map((status) => [status, parsed.byStatus[status] ?? 0]),
    ),
    byTeam: Object.fromEntries(
      TEAMS.map((team) => [team, parsed.byTeam[team] ?? 0]),
    ),
    byPriority: Object.fromEntries(
      PRIORITIES.map((priority) => [
        priority,
        parsed.byPriority[priority] ?? 0,
      ]),
    ),
    latest: parsed.latest,
  };
}
