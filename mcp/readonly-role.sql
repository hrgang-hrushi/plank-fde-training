-- A Postgres role that can only read WorkBot's tables, for the database MCP
-- server. Run once per database, as its owner:
--   psql -d workbot -f mcp/readonly-role.sql
-- then set DATABASE_READONLY_URL=postgres://workbot_readonly@localhost/workbot
-- in .env.local. Idempotent: safe to run again.
do $$
begin
  if not exists (select from pg_roles where rolname = 'workbot_readonly') then
    create role workbot_readonly login;
  end if;
end
$$;
grant connect on database workbot to workbot_readonly;
grant usage on schema public to workbot_readonly;
grant select on all tables in schema public to workbot_readonly;
-- Tables created later by the app's schema are readable too.
alter default privileges in schema public grant select on tables to workbot_readonly;
