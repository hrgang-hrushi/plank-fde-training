import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import { PriorityBadge, formatLabel } from "@/components/request-badges";
import { TeamBarChart } from "@/components/team-bar-chart";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { STATUSES } from "@/lib/requests/schema";
import { listRequests } from "@/lib/requests/store";
import {
  LATEST_LIMIT,
  openRequestsPerTeam,
  summarizeRequests,
} from "@/lib/requests/summary";

export default function AdminOverviewPage() {
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Overview</h1>
      <Suspense
        fallback={<p className="text-muted-foreground">Loading overview…</p>}
      >
        <Overview />
      </Suspense>
    </div>
  );
}

async function Overview() {
  // Counts change whenever a request is filed, so read the store per request.
  await io();
  const requests = await listRequests();
  const { counts, latest } = summarizeRequests(requests);
  const perTeam = openRequestsPerTeam(requests);

  return (
    <>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {STATUSES.map((status) => (
          <Card key={status} size="sm">
            <CardHeader>
              <CardDescription>{formatLabel(status)}</CardDescription>
              <CardTitle className="text-3xl tabular-nums">
                {counts[status]}
              </CardTitle>
            </CardHeader>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Open requests per team</CardTitle>
          <CardDescription>
            Requests still waiting to be picked up.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TeamBarChart data={perTeam} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Latest requests</CardTitle>
          <CardDescription>The {LATEST_LIMIT} most recent.</CardDescription>
        </CardHeader>
        <CardContent>
          {latest.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No requests yet.{" "}
              <Link href="/requests/new" className="underline">
                File one
              </Link>
              .
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {latest.map((request) => (
                <li
                  key={request.id}
                  className="flex items-center justify-between gap-4 py-2"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/requests/${encodeURIComponent(request.id)}`}
                      className="block truncate font-medium hover:underline"
                    >
                      {request.title}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {formatLabel(request.team)}
                    </p>
                  </div>
                  <PriorityBadge priority={request.priority} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}
