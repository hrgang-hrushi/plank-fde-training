import { query } from "./db";
import { config } from "./config";
export async function allow(key: string, limit = 20) {
  const rows = await query(
    `insert into visitor_limits(visitor) values($1) on conflict(visitor) do update set
hits=case when visitor_limits.started<=now()-interval '5 minutes' then 1 else visitor_limits.hits+1 end,
started=case when visitor_limits.started<=now()-interval '5 minutes' then now() else visitor_limits.started end returning hits`,
    [key],
  );
  return Number(rows[0].hits) <= limit;
}
export async function trace(
  tenant: string,
  version: number,
  model: string,
  ms: number,
  ok: boolean,
  input = 0,
  output = 0,
  cached = 0,
  dollars: number | null = null,
) {
  await query(
    "insert into traces(tenant,prompt,model,ms,ok,input,output,cached,dollars) values(md5($1),$2,$3,$4,$5,$6,$7,$8,$9)",
    [tenant, version, model, ms, ok, input, output, cached, dollars],
  );
}
export async function traceSummary(hours: number) {
  return (
    await query<{
      calls: number;
      errors: number;
      dollars: number;
      p50: number;
      p95: number;
      cached: number;
      unpriced: number;
    }>(
      `select count(*)::int calls,count(*) filter(where not ok)::int errors,coalesce(sum(dollars),0) dollars,count(*) filter(where dollars is null)::int unpriced,coalesce(sum(cached),0)::int cached,
coalesce(percentile_cont(0.5) within group(order by ms),0) p50,coalesce(percentile_cont(0.95) within group(order by ms),0) p95 from traces where created_at>now()-make_interval(hours=>$1)`,
      [hours],
    )
  )[0];
}
export async function watch() {
  const hour = await traceSummary(1),
    day = await traceSummary(24);
  const alerts = [];
  if (hour.calls >= 10 && hour.errors / hour.calls > 0.1)
    alerts.push("Chat failures exceeded 10% this hour");
  if (day.dollars > (config.alertDaily ?? 5))
    alerts.push("Daily model budget exceeded");
  for (const message of alerts)
    await query(
      "insert into notifications(owner,message,ref) values('ops',$1,$1||date_trunc('hour',now())::text) on conflict do nothing",
      [message],
    );
  return alerts;
}

/** Retention operates on timestamps without logging any stored data. */
export async function pruneTelemetry() {
  await query(
    "delete from traces where created_at < now() - interval '30 days'",
  );
  await query(
    "delete from failovers where created_at < now() - interval '30 days'",
  );
  await query(
    "delete from visitor_limits where started < now() - interval '1 day'",
  );
}
