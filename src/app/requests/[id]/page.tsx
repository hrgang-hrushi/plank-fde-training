import { listDocuments } from "@/lib/documents";
import { RecordingUpload, RecordingQuestion } from "@/components/recordings";
import { listRecordings } from "@/lib/recordings";
import Markdown from "react-markdown";
import { InvestigateButton } from "@/components/investigate-button";
import { latestReport } from "@/lib/reports";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  PriorityBadge,
  StatusBadge,
  TeamBadge,
  formatLabel,
} from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { track } from "@/lib/analytics";
import { ASSIGNEE_MAX, type WorkRequest } from "@/lib/requests/schema";
import { getRequest } from "@/lib/requests/store";
import { nextStatuses } from "@/lib/requests/transitions";
import { changeAssignee, changeStatus, investigateRequest } from "./actions";

export const maxDuration = 60;
export const metadata: Metadata = { title: "Request" };

// Server-rendered, so format in a fixed zone rather than the server's own.
const CREATED_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "UTC",
});

export default function RequestDetailPage({
  params,
}: PageProps<"/requests/[id]">) {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <Link
          href="/requests"
          className="text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          ← All requests
        </Link>
        <Suspense
          fallback={<p className="text-muted-foreground">Loading request…</p>}
        >
          {params.then(({ id }) => (
            <RequestDetail id={id} />
          ))}
        </Suspense>
      </main>
    </div>
  );
}

async function RequestDetail({ id }: { id: string }) {
  // The store changes at runtime, so read it per request, not at build time.
  await io();
  const request = await getRequest(id);
  if (!request) notFound();
  const report = await latestReport(request.id);
  await track("request_viewed", {
    requestId: request.id,
    team: request.team,
    status: request.status,
  });

  return (
    <article className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold break-words">{request.title}</h1>
      <dl className="grid grid-cols-[max-content_1fr] items-center gap-x-6 gap-y-3 text-sm">
        <dt className="text-muted-foreground">Team</dt>
        <dd>
          <TeamBadge team={request.team} />
        </dd>
        <dt className="text-muted-foreground">Priority</dt>
        <dd>
          <PriorityBadge priority={request.priority} />
        </dd>
        <dt className="text-muted-foreground">Status</dt>
        <dd>
          <StatusBadge status={request.status} />
        </dd>
        <dt className="text-muted-foreground">Assignee</dt>
        <dd>
          {request.assignee ?? (
            <span className="text-muted-foreground">Unassigned</span>
          )}
        </dd>
        <dt className="text-muted-foreground">ID</dt>
        <dd>
          <code className="text-xs break-all">{request.id}</code>
        </dd>
        <dt className="text-muted-foreground">Created</dt>
        <dd>
          <time dateTime={request.createdAt}>
            {CREATED_FORMAT.format(new Date(request.createdAt))} UTC
          </time>
        </dd>
      </dl>
      <section aria-labelledby="change-status" className="flex flex-col gap-3">
        <h2
          id="change-status"
          className="text-sm font-medium text-muted-foreground"
        >
          Change status
        </h2>
        <div className="flex flex-wrap gap-2">
          {nextStatuses(request.status).map((status) => (
            <form key={status} action={changeStatus.bind(null, id, status)}>
              <Button type="submit" variant="outline">
                {formatLabel(status)}
              </Button>
            </form>
          ))}
        </div>
      </section>
      <AssigneeForm request={request} />
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Details</h2>
        {request.details ? (
          <p className="whitespace-pre-wrap">{request.details}</p>
        ) : (
          <p className="text-muted-foreground">No details given.</p>
        )}
      </section>
      <section
        aria-labelledby="research-heading"
        className="space-y-3 border-t pt-5"
      >
        <h2 id="research-heading" className="font-semibold">
          Research
        </h2>
        <form action={investigateRequest.bind(null, id)}>
          <InvestigateButton />
        </form>
        {report ? (
          <>
            <p className="text-sm text-muted-foreground">
              {report.findings.length} findings · ${report.dollars.toFixed(4)} ·{" "}
              {CREATED_FORMAT.format(new Date(report.createdAt))} UTC
            </p>
            <div className="prose prose-sm dark:prose-invert max-w-none break-words">
              <Markdown>{report.report}</Markdown>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            No investigation report yet.
          </p>
        )}
      </section>
      <section className="space-y-4 border-t pt-5">
        <h2 className="font-semibold">Recordings</h2>
        <RecordingUpload id={id} />
        {(await listRecordings(request.id)).map((r) => (
          <div className="space-y-2 rounded border p-4 break-words" key={r.id}>
            <strong>{r.name}</strong> · {Math.ceil(r.seconds)}s ·{" "}
            {CREATED_FORMAT.format(new Date(r.created_at))} UTC
            <p className="whitespace-pre-wrap">{r.summary}</p>
            <RecordingQuestion scenes={r.scenes} />
          </div>
        ))}
      </section>
      {(await listDocuments(request.id)).map(({ record, name }) => (
        <section key={name} className="space-y-2 border-t pt-5">
          <h2 className="font-semibold">Documents · {name}</h2>
          <dl>
            {Object.entries(record.data).map(([k, v]) => (
              <div
                key={k}
                className="grid grid-cols-3 gap-2 border-b py-2 text-sm"
              >
                <dt>
                  {k}{" "}
                  {record.review.includes(k) && (
                    <strong className="rounded bg-amber-100 p-1 text-amber-900">
                      Check
                    </strong>
                  )}
                </dt>
                <dd className="col-span-2 break-words">
                  {typeof v === "string" ? v : JSON.stringify(v)}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ))}
    </article>
  );
}

function AssigneeForm({ request }: { request: WorkRequest }) {
  return (
    <section aria-labelledby="assign" className="flex flex-col gap-3">
      <h2 id="assign" className="text-sm font-medium text-muted-foreground">
        Assign
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <form
          action={changeAssignee.bind(null, request.id)}
          className="flex items-center gap-2"
        >
          <Label htmlFor="assignee" className="sr-only">
            Assignee name
          </Label>
          <Input
            // Remount after a save, so the box shows the stored name.
            key={request.assignee ?? ""}
            id="assignee"
            name="assignee"
            defaultValue={request.assignee ?? ""}
            maxLength={ASSIGNEE_MAX}
            placeholder="Name"
            autoComplete="off"
            className="w-56"
          />
          <Button type="submit" variant="outline">
            Save
          </Button>
        </form>
        {request.assignee && (
          <form action={changeAssignee.bind(null, request.id)}>
            <Button type="submit" variant="ghost">
              Unassign
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
