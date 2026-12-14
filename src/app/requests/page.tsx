import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense } from "react";
import {
  PriorityBadge,
  StatusBadge,
  formatLabel,
} from "@/components/request-badges";
import { RequestSearch } from "@/components/request-search";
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
import {
  filterHref,
  filterRequests,
  parseRequestFilters,
  type RequestFilters,
} from "@/lib/requests/filters";
import { STATUSES, TEAMS, type WorkRequest } from "@/lib/requests/schema";
import { listRequests } from "@/lib/requests/store";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Requests" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function RequestsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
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
          <FilteredRequests searchParams={searchParams} />
        </Suspense>
      </main>
    </div>
  );
}

async function FilteredRequests({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const filters = parseRequestFilters(await searchParams);
  // The store changes at runtime, so read it per request, not at build time.
  await io();
  const requests = await listRequests();

  if (requests.length === 0) return <NoRequestsYet />;

  return (
    <>
      <RequestFilterLinks filters={filters} />
      <RequestsTable requests={filterRequests(requests, filters)} />
    </>
  );
}

function RequestFilterLinks({ filters }: { filters: RequestFilters }) {
  return (
    <div className="flex flex-col gap-2">
      <RequestSearch filters={filters} />
      <FilterRow
        label="Team"
        options={TEAMS}
        current={filters.team}
        hrefFor={(team) => filterHref({ ...filters, team })}
      />
      <FilterRow
        label="Status"
        options={STATUSES}
        current={filters.status}
        hrefFor={(status) => filterHref({ ...filters, status })}
      />
    </div>
  );
}

function FilterRow<T extends string>({
  label,
  options,
  current,
  hrefFor,
}: {
  label: string;
  options: readonly T[];
  current: T | undefined;
  hrefFor: (value: T | undefined) => string;
}) {
  const links = [
    { key: "all", label: "All", value: undefined },
    ...options.map((value) => ({
      key: value,
      label: formatLabel(value),
      value,
    })),
  ];

  return (
    <nav
      aria-label={`Filter by ${label.toLowerCase()}`}
      className="flex flex-wrap items-center gap-1"
    >
      <span className="w-14 text-sm text-muted-foreground">{label}</span>
      {links.map((link) => {
        const isCurrent = link.value === current;
        return (
          <Link
            key={link.key}
            href={hrefFor(link.value)}
            aria-current={isCurrent ? "page" : undefined}
            className={cn(
              "rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground",
              isCurrent && "bg-muted font-medium text-foreground",
            )}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function NoRequestsYet() {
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

function RequestsTable({ requests }: { requests: readonly WorkRequest[] }) {
  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed p-10 text-center">
        <p className="text-muted-foreground">
          No requests match this search and these filters.
        </p>
        <Link
          href={filterHref({})}
          className={buttonVariants({ variant: "outline" })}
        >
          Clear search and filters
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
          <TableHead>Assignee</TableHead>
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
            <TableCell className="whitespace-normal">
              {request.assignee ?? (
                <span className="text-muted-foreground">Unassigned</span>
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
