import { z } from "zod";
import { query } from "./db";
const scope = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const text = z.string().trim().min(1).max(500);
const base = {
  id: text,
  revision: z.iso.datetime(),
  raw: z.record(z.string(), z.unknown()),
};
export const canonical = z.discriminatedUnion("kind", [
  z.object({
    ...base,
    kind: z.literal("ticket"),
    title: text,
    state: z.enum(["open", "closed"]),
    team: z.enum(["operations", "finance", "support"]).default("operations"),
  }),
  z.object({
    ...base,
    kind: z.literal("contact"),
    email: z.email(),
    phone: z.string().max(40),
  }),
  z.object({
    ...base,
    kind: z.literal("deal"),
    name: text,
    cents: z.number().int().nonnegative(),
    flagged: z.boolean().default(false),
  }),
]);
type RecordData = z.infer<typeof canonical>;
export function mapGithub(
  value: unknown,
): Extract<RecordData, { kind: "ticket" }> {
  const input = z
    .object({
      number: z.number().int().positive(),
      title: text,
      state: z.enum(["open", "closed"]),
      updated_at: z.iso.datetime(),
    })
    .parse(value);
  return canonical.options[0].parse({
    kind: "ticket",
    id: String(input.number),
    title: input.title,
    state: input.state,
    revision: input.updated_at,
    raw: input,
  });
}
export function harmonize(input: RecordData) {
  const rules: string[] = [];
  const record = { ...input };
  if (record.kind === "contact") {
    record.email = record.email.toLowerCase();
    record.phone = record.phone.replace(/[^+0-9]/g, "");
    rules.push("email-lowercase", "phone-digits");
  } else if (record.kind === "deal") {
    record.flagged = record.cents >= 1_000_000;
    rules.push("large-deal");
  } else {
    record.team = /invoice|payment/i.test(record.title)
      ? "finance"
      : /refund|customer/i.test(record.title)
        ? "support"
        : "operations";
    rules.push("ticket-keywords");
  }
  return { record, rules };
}
export async function syncRecord(
  workspace: string,
  source: string,
  input: unknown,
  channel: "pull" | "webhook" | "reconcile",
) {
  const { record, rules } = harmonize(canonical.parse(input));
  const rows = await query(
    `with changed as (
  insert into unified_records(workspace,source,kind,external_id,revision,body) values($1,$2,$3,$4,$5,$6::jsonb)
  on conflict(workspace,source,kind,external_id) do update set body=excluded.body,revision=excluded.revision,received=now()
  where unified_records.revision<excluded.revision returning kind
 ) insert into unified_audit(workspace,source,kind,external_id,revision,channel,rules)
 select $1,$2,kind,$4,$5,$7,$8::jsonb from changed returning kind`,
    [
      scope.parse(workspace),
      scope.parse(source),
      record.kind,
      record.id,
      record.revision,
      JSON.stringify(record),
      channel,
      JSON.stringify(rules),
    ],
  );
  return rows.length === 1;
}
export async function cachedRecords(
  workspace: string,
  kind: RecordData["kind"],
  maxAgeSeconds: number,
) {
  const rows = await query<{ body: unknown; source: string; age: number }>(
    `select body,source,extract(epoch from now()-received)::float as age from unified_records
 where workspace=$1 and kind=$2 order by revision desc,source,external_id limit 100`,
    [scope.parse(workspace), kind],
  );
  return rows.map((r) => {
    const { raw, ...data } = canonical.parse(r.body);
    void raw;
    return {
      source: r.source,
      ageSeconds: r.age,
      stale: r.age > maxAgeSeconds,
      data,
    };
  });
}
