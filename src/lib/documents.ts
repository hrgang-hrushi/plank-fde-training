import { query } from "./db";
import { extractLocal } from "./extract";
import { getRequest } from "./requests/store";
import { RequestInputSchema } from "./requests/schema";
export type DocumentRecord = ReturnType<typeof extractLocal>;
export function toRequest(doc: DocumentRecord, name: string) {
  const { kind, data } = doc;
  return RequestInputSchema.parse({
    title: (kind + " · " + name).slice(0, 120),
    team:
      kind === "invoice"
        ? "finance"
        : "intent" in data && ["question", "complaint"].includes(data.intent)
          ? "support"
          : "operations",
    priority: "urgency" in data ? data.urgency : "medium",
  });
}
export async function fileDocument(
  name: string,
  doc: DocumentRecord,
  id: string = crypto.randomUUID(),
) {
  const { title, team, priority } = toRequest(doc, name);
  await query(
    `with filed as (insert into requests(id,title,team,priority) values($1,$2,$3,$4) on conflict(id) do nothing returning id)
insert into documents(request_id,name,record) select id,$5,$6::jsonb from filed`,
    [id, title, team, priority, name, JSON.stringify(doc)],
  );
  return { request: await getRequest(id), document: doc };
}
export function listDocuments(id: string) {
  return query<{ name: string; record: DocumentRecord }>(
    "select name,record from documents where request_id=$1",
    [id],
  );
}
