import { query } from "./db";
import { extractLocal } from "./extract";
import { schemas } from "./document-model";
import { fileDocument, type DocumentRecord } from "./documents";
import { z } from "zod";
type Item = {
  id: string;
  owner: string;
  name: string;
  source: string;
  record: DocumentRecord | null;
  status: string;
  updated: Date;
};
export async function receive(owner: string, name: string, source: string) {
  const id = crypto.randomUUID();
  await query("insert into inbox(id,owner,name,source) values($1,$2,$3,$4)", [
    id,
    z.uuid().parse(owner),
    z.string().min(1).max(255).parse(name),
    z.string().trim().min(1).max(20000).parse(source),
  ]);
  return id;
}
export async function item(id: string) {
  return (await query<Item>("select * from inbox where id=$1", [id]))[0];
}
export function listInbox(owner: string) {
  return query<Item>(
    "select * from inbox where owner=$1 order by updated desc limit 50",
    [owner],
  );
}
export async function advance(id: string) {
  let row = await item(id);
  if (!row) return;
  if (row.status === "received") {
    const record = extractLocal(row.source);
    const status = record.review.length ? "awaiting_review" : "approved";
    await query(
      `with moved as (update inbox set record=$2::jsonb,status=$3,source='',updated=now() where id=$1 and status='received' returning id,owner,name,status)
insert into notifications(owner,message,ref) select owner,'Review '||name,id::text||'-review' from moved where status='awaiting_review' on conflict do nothing`,
      [id, JSON.stringify(record), status],
    );
    row = await item(id);
  }
  if (row.status === "approved" && row.record) {
    await fileDocument(row.name, row.record, id);
    await query(
      `with moved as (update inbox set status='stored',updated=now() where id=$1 and status='approved' returning owner,name,id)
insert into notifications(owner,message,ref) select owner,'Filed '||name,id::text||'-filed' from moved on conflict do nothing`,
      [id],
    );
  }
  return (await item(id)).status;
}
export async function review(
  owner: string,
  id: string,
  approve: boolean,
  corrections: unknown = {},
) {
  const row = await item(id);
  if (!row?.record || row.owner !== owner || row.status !== "awaiting_review")
    return false;
  const doc = row.record;
  if (approve) {
    const patch = z.record(z.string(), z.unknown()).parse(corrections);
    doc.data = schemas[doc.kind].strict().parse({ ...doc.data, ...patch });
    doc.review = [];
  }
  const updated = await query(
    "update inbox set status=$3,record=$4::jsonb,updated=now() where id=$1 and owner=$2 and status='awaiting_review' and updated>now()-interval '3 days' returning id",
    [id, owner, approve ? "approved" : "rejected", JSON.stringify(doc)],
  );
  if (updated.length && approve) await advance(id);
  return !!updated.length;
}
export async function reminders(owner: string | null = null) {
  await query(
    "update inbox set status='expired' where status='awaiting_review' and updated<=now()-interval '3 days' and ($1::text is null or owner=$1)",
    [owner],
  );
  await query(
    `insert into notifications(owner,message,ref) select owner,'Still waiting · '||name,id::text||current_date::text from inbox where status='awaiting_review' and updated<=now()-interval '1 day' and ($1::text is null or owner=$1) on conflict do nothing`,
    [owner],
  );
  const pending = await query<{ id: string }>(
    "select id from inbox where status in ('received','approved') and ($1::text is null or owner=$1) order by updated limit 30",
    [owner],
  );
  await Promise.allSettled(pending.map(({ id }) => advance(id)));
}
export function notifications(owner: string) {
  return query<{ message: string; ref: string }>(
    "select message,ref from notifications where owner=$1 order by created_at desc limit 20",
    [owner],
  );
}
