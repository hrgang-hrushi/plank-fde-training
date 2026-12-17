import { Suspense } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { visitorId } from "@/lib/visitor";
import { listInbox, notifications } from "@/lib/inbox";
import { uploadDocuments, decide, resume } from "./actions";
export default function Page() {
  return (
    <Suspense fallback="Loading inbox…">
      <Inbox />
    </Suspense>
  );
}
async function Inbox() {
  const owner = await visitorId();
  if (!owner) return <p>Enable cookies to open your inbox.</p>;
  const rows = await listInbox(owner);
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Document inbox</h1>
      <p>
        Upload up to ten sample text files, 20 KB each. Filed requests are
        public. Reviews expire after three days.
      </p>
      <form className="space-y-3" action={uploadDocuments}>
        <input
          required
          className="block file:underline"
          type="file"
          multiple
          name="files"
          accept=".txt"
          aria-label="Text documents"
        />
        <Button>Process files</Button>
      </form>
      <form action={resume}>
        <Button variant="outline">Resume pending work and run reminders</Button>
      </form>
      {rows.map((r) => (
        <article className="space-y-3 rounded border p-4" key={r.id}>
          <h2 className="font-semibold">
            {r.name} · {r.record?.kind} · {r.status}
          </h2>
          <p className="text-sm">{new Date(r.updated).toISOString()}</p>
          {r.status === "stored" && (
            <Link className="underline" href={"/requests/" + r.id}>
              View ticket
            </Link>
          )}
          {r.status === "awaiting_review" && r.record && (
            <form className="space-y-2" action={decide.bind(null, r.id)}>
              <p>Check {r.record.review.join(", ")}</p>
              <textarea
                aria-label="Correct fields as JSON"
                className="w-full rounded border p-2 font-mono text-sm"
                rows={9}
                name="fields"
                defaultValue={JSON.stringify(r.record.data, null, 2)}
              />
              <Button name="decision" value="approve">
                Approve edits
              </Button>{" "}
              <Button variant="outline" name="decision" value="reject">
                Reject
              </Button>
            </form>
          )}
        </article>
      ))}
      <h2 className="font-semibold">Notification outbox</h2>
      {(await notifications(owner)).map((n) => (
        <p key={n.ref}>{n.message}</p>
      ))}
    </div>
  );
}
