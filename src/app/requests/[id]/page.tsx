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
import { track } from "@/lib/analytics";
import { getRequest } from "@/lib/requests/store";
import { nextStatuses } from "@/lib/requests/transitions";
import { changeStatus } from "./actions";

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
      <section className="flex flex-col gap-2">
        <h2 className="text-sm font-medium text-muted-foreground">Details</h2>
        {request.details ? (
          <p className="whitespace-pre-wrap">{request.details}</p>
        ) : (
          <p className="text-muted-foreground">No details given.</p>
        )}
      </section>
    </article>
  );
}
