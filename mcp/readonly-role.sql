-- A Postgres role that can only read WorkBot's tables, for the database MCP
-- server. Run once per database, as its owner, against the database the app
-- uses (`workbot` locally, `neondb` on Neon):
--   psql "$DATABASE_URL" -f mcp/readonly-role.sql
-- Where the server requires passwords (Neon, most hosted Postgres), set one:
--   psql "$DATABASE_URL" -v readonly_password='...' -f mcp/readonly-role.sql
-- then put DATABASE_READONLY_URL in .env.local: the app's URL with
-- workbot_readonly (and that password) as the user. Idempotent: safe to run
-- again.
\set ON_ERROR_STOP on
do $$
begin
  if not exists (select from pg_roles where rolname = 'workbot_readonly') then
    create role workbot_readonly login;
  end if;
  -- Whichever database this runs in, not a fixed name.
  execute format(
    'grant connect on database %I to workbot_readonly',
    current_database()
  );
end
$$;
\if :{?readonly_password}
alter role workbot_readonly password :'readonly_password';
\endif
grant usage on schema public to workbot_readonly;
grant select on all tables in schema public to workbot_readonly;
-- Tables created later by the app's schema are readable too.
alter default privileges in schema public grant select on tables to workbot_readonly;
