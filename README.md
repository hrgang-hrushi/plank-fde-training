# plank-fde-training

Your project for Plank's [AI FDE Course](https://joinplank.com/ai-fde-course).

One repository for the whole course. Day 1 scaffolds it, and every day after
adds to it: WorkBot, an enterprise workflow platform, grows here week by week.
There are no per-day folders. The project is the deliverable.

## Day 9: generated pages

Open `/dashboards` to build an operations dashboard, a request intake form, or a
request explorer. WorkBot streams a `json-render` spec from a catalog of 23
approved components. Dashboards use live request counts, tables can be sorted
and filtered, and the generated form creates a request through `/api/requests`.
Follow-up prompts can change a chart while keeping the rest of the page.

The generator uses a no-cost prompt interpreter because no model API key is
configured. It supports request dashboards, charts, timelines and forms; it
does not claim to understand arbitrary prompts. Sales prompts show an honest
unavailable state until a sales data source is connected.

## How verification works

When you finish a day, open the day's page in the course and press
**Verify Day N**. Plank reads this public repository (it never writes to it)
and checks whether the commits since your last verified day are broadly that
day's work. What the day ships is the yardstick, and partial progress counts.
Days verify in order.

Keep commits small and messages honest. They are what the check reads.

## Structure

Yours to decide. From Week 6 the course moves WorkBot into a config-first
monorepo, so a layout with room for several apps and shared packages saves a
move later.

## Your profile

Every verified day appears on your public profile at
`joinplank.com/fde/<your-github-login>`, with what you shipped and the skills
it added. The repository description links to it; add the same link as the
repository's website so it shows under the name.

## Deploy and monitor

Run `pnpm check` and `DATABASE_URL=memory:// pnpm eval --prompt chat@2 --runs 2` before rollout. The default chat runs locally with no provider. The 12 examples grade the actual streamed text by citation and phrase checks, not a paid judge. Use separate Vercel environments and Postgres databases for staging previews and production on main. Keep secrets server-side and use .env.example as the inventory. Check /api/health against the merge SHA and database status. Redeploy the last healthy revision to roll back.

Use /admin/inbox for sample text. Without Inngest credentials the browser action runs jobs immediately and the resume button retries pending work and checks reminders. To enable scheduling, sync /api/inngest with both Inngest keys set. Reminders run daily at 09:00 UTC and the watch runs hourly. Messages stay in the database outbox. No mail is sent. Without credentials, use Check alerts with a configured PROMPT_ADMIN_KEY. The public /admin/prompts page otherwise stays read-only. New prompts begin at 0%. Restore v1 to 100% to roll back. Local rules implement the first two styles only.

Provider traces record token counts and elapsed time without message content. Optional per-million rates estimate cost for a single pricing tier, including cached input at the full rate. Leave rates unset for unknown prices. The watch flags over 10% failures across at least ten hourly calls or over the daily budget ($5 default). The visitor limit is 20 chat requests per five-minute window. Cookie-less clients share a bucket. This training site has public tickets and anonymous sessions. Use synthetic data only.
