import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import {
  PriorityBadge,
  StatusBadge,
  formatLabel,
} from "@/components/request-badges";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { listRequests } from "@/lib/requests/store";

export const metadata: Metadata = { title: "Requests" };

export default function RequestsPage() {
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 p-6">
      <SiteHeader />
      <main className="flex flex-col gap-6">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold">Requests</h1>
          <Link href="/requests/new" className={buttonVariants()}>
            New request
          </Link>
        </div>
        <Suspense
          fallback={<p className="text-muted-foreground">Loading requests…</p>}
        >
          <RequestsTable />
        </Suspense>
      </main>
    </div>
  );
}

async function RequestsTable() {
  // The store changes at runtime, so read it per request, not at build time.
  await io();
  const requests = await listRequests();

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed p-10 text-center">
        <p className="text-muted-foreground">No requests yet.</p>
        <Link
          href="/requests/new"
          className={buttonVariants({ variant: "outline" })}
        >
          File the first request
        </Link>
      </div>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Title</TableHead>
          <TableHead>Team</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {requests.map((request) => (
          <TableRow key={request.id}>
            <TableCell className="font-medium whitespace-normal">
              <Link
                href={`/requests/${encodeURIComponent(request.id)}`}
                className="underline-offset-4 hover:underline"
              >
                {request.title}
              </Link>
            </TableCell>
            <TableCell>{formatLabel(request.team)}</TableCell>
            <TableCell>
              <PriorityBadge priority={request.priority} />
            </TableCell>
            <TableCell>
              <StatusBadge status={request.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
