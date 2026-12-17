import {
  ASSIGNEE_MAX,
  PRIORITIES,
  STATUSES,
  TEAMS,
} from "@/lib/requests/schema";

/** `'a', 'b'` for a check constraint. The values are our own constants. */
function sqlList(values: readonly string[]): string {
  return values.map((value) => `'${value}'`).join(", ");
}

/**
 * The database schema, run at startup. Every statement is idempotent, so it
 * is safe to run on every start, against a new or an existing database.
 */
export const SCHEMA: readonly string[] = [
  `create table if not exists notes (id uuid primary key, text text not null, created_at timestamptz not null default now())`,
  `create table if not exists requests (
    id uuid primary key,
    title text not null,
    details text not null default '',
    team text not null check (team in (${sqlList(TEAMS)})),
    priority text not null check (priority in (${sqlList(PRIORITIES)})),
    status text not null default 'open' check (status in (${sqlList(STATUSES)})),
    created_at timestamptz not null default now(),
    -- Insertion order: breaks ties between requests filed in the same instant.
    seq bigint generated always as identity
  )`,
  `create index if not exists requests_created_at_idx on requests (created_at desc, seq desc)`,
  // WB-16. Added after the table shipped, so existing databases get it too.
  `alter table requests add column if not exists assignee text
    check (assignee is null or char_length(assignee) between 1 and ${ASSIGNEE_MAX})`,
  `create table if not exists memories (
    visitor text not null,
    kind text not null check (kind in ('preference', 'entity', 'case')),
    text text not null,
    created_at timestamptz not null default now(),
    unique (visitor, text)
  )`,
  `create table if not exists chunks (
    id text primary key, path text not null, section text not null, title text not null,
    heading text not null, text text not null,
    search tsvector generated always as (
      setweight(to_tsvector('english', title || ' ' || heading), 'A') ||
      setweight(to_tsvector('english', text), 'B')
    ) stored
  )`,
  `create index if not exists chunks_search_idx on chunks using gin(search)`,
  `create table if not exists reports (
    id uuid primary key,
    request_id uuid not null references requests(id) on delete cascade,
    report text not null,
    findings jsonb not null,
    dollars double precision not null,
    created_at timestamptz not null default now(),
    seq bigint generated always as identity
  )`,
  `create index if not exists reports_latest_idx on reports(request_id, created_at desc, seq desc)`,
  `create table if not exists recordings(id uuid primary key, request_id uuid not null references requests(id) on delete cascade, name text not null, seconds float not null, scenes jsonb not null, summary text not null,created_at timestamptz default now())`,
  `create table if not exists documents(request_id uuid primary key references requests(id) on delete cascade,name text not null,record jsonb not null,created_at timestamptz default now())`,
  `create table if not exists inbox(id uuid primary key,owner text not null,name text not null,source text not null,record jsonb,status text not null default 'received',updated timestamptz not null default now())`,
  `create table if not exists notifications(ref text primary key,owner text not null,message text not null,created_at timestamptz default now())`,
];
