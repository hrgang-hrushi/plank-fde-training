import { query } from "./db";
import { SYSTEM_PROMPT } from "./system-prompt";
export function bucket(key: string) {
  let h = 2166136261;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 100;
}
export async function versions() {
  await query(
    "insert into prompts(version,body,note,share) values(1,$1,'Original',90),(2,$2,'Lead with the source',10) on conflict do nothing",
    [SYSTEM_PROMPT, SYSTEM_PROMPT + " Put the policy name first."],
  );
  return query<{ version: number; body: string; note: string; share: number }>(
    "select version,body,note,share from prompts order by version",
  );
}
export async function promptOf(key: string) {
  const rows = await versions();
  let n = bucket(key);
  return rows.find((r) => (n -= r.share) < 0) ?? rows[0];
}
