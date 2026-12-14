# WorkBot backlog

A mirror of the Linear team **WB** (WorkBot): https://linear.app/hershey/team/WB. Designs: [WorkBot screens](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg) in Figma. Each ticket has 2 to 4 acceptance criteria and a size: **S** is under an hour, **M** is 2 to 4 hours. Tickets with a screen link their Figma frame.

A request is a piece of work filed for a team (operations, finance, support, ...). Requests have a title, details, a team, a priority and a status.

## Done (Day 1)

### WB-1 Health endpoint · S · Done

- `GET /api/health` returns `{ status: "ok", commit }`, where `commit` is the first 7 characters of the deployed commit.
- The value is read from `src/lib/config.ts`, the only module that reads `process.env`.

### WB-2 Settings page · S · Done

- `/settings` shows the environment and the commit from `config.ts` in a Card, with a Badge for the environment.

### WB-3 Landing page · S · Done

- `/` has a header with the product name and a link to settings, one paragraph on what WorkBot is for, and buttons to settings and the health check.

### WB-4 Site polish: 404, favicon, robots, metadata, footer · S · Done

- An unknown path returns the custom 404 page; `/robots.txt` and `/icon.svg` are served; pages have a title template; a footer shows on every page.

## Day 3 (done)

### WB-5 Request data model · S · Done

- A Zod schema `RequestInput` validates `title` (trimmed, 3–120 chars), `details` (trimmed, up to 2000 chars, default `""`), `team` (one of `operations`, `finance`, `support`, `engineering`, `people`) and `priority` (one of `low`, `medium`, `high`, `urgent`, default `medium`); the type is exported with `z.infer`.
- `createRequest(input)` validates the input, assigns an `id`, `status: "open"` and `createdAt`, stores it and returns it; invalid input is rejected with the Zod issues and nothing is stored.
- `listRequests()` returns every stored request, newest first. The store is an in-memory list shared through `globalThis`, so it survives hot reloads.
- Unit tests cover trimming, defaults, rejection, and newest-first order.

### WB-6 Intake form · M · Done · Figma: [Requests / New](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=3-2)

- `/requests/new` has fields for title (Input), details (Textarea), team and priority (NativeSelect), with the select options taken from the schema's lists.
- The form submits through a Server Action; invalid input shows each error under its field and keeps the values entered.
- Valid input creates the request and redirects to `/requests`.

### WB-7 Requests list · S · Done · Figma: [Requests / List](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=2-2)

- `/requests` shows every request in a Table, newest first: title, team, priority and status, with Badges for priority and status.
- With no requests it shows an empty state with a button to `/requests/new`; otherwise a "New request" button sits above the table.
- The site header links to `/requests`.

### WB-8 Requests API · S · Done

- `GET /api/requests` returns `{ requests: [...] }`, newest first.
- `POST /api/requests` validates the body with the same schema as WB-5: `201` with the created request, `400` with the issues for invalid input or invalid JSON.
- Tests parse every response through a response schema.

### WB-9 Admin console shell · S · Done · Figma: [Admin / Overview](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=4-2)

- `/admin` has a layout with side navigation to Overview and Settings that marks the current page.
- The layout wraps every page under `/admin`.

### WB-10 Admin overview · M · Done · Figma: [Admin / Overview](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=4-2)

- `/admin` shows one Card per status with its count of requests.
- Below the cards, the 5 latest requests are listed with title, team and priority, each linking to the list.
- Counts and the list read the store at request time, so a new request appears without a deploy.

### WB-11 Move settings into the admin console · S · Done · Figma: [Admin / Settings](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=1-2)

- The settings page moves from `/settings` to `/admin/settings`, inside the admin layout.
- `/settings` redirects permanently to `/admin/settings`, and every link in the app points to the new path.

## Day 4 (WB-12 to WB-15 and WB-21 done)

### WB-12 Request detail page · S · Done · Figma: _Requests / Detail_

- `/requests/[id]` shows every field of one request, with Badges for priority and status.
- An unknown id renders the 404 page.
- Titles on the list and overview link to the detail page.

### WB-13 Change a request's status · M · Done · Figma: _Requests / Detail_

- The detail page has one button for each status the request can move to (`open`, `in_progress`, `done`, `cancelled`); each saves through a Server Action that calls `refresh()`. Moves the rule forbids are not offered.
- `PATCH /api/requests/[id]` accepts `{ status }`: `200` with the updated request, `400` for an invalid status, `404` for an unknown id.
- A request that is `done` or `cancelled` cannot move back to `open` (`409`).

### WB-14 Filter the list by team and status · S · Done

- `/requests` has team and status filters that set `?team=` and `?status=` query parameters.
- The table shows only matching requests; an unknown value is ignored.
- `GET /api/requests` accepts the same parameters.

### WB-15 Company policies as Markdown · S · Done

- Policies live as Markdown in `content/policies/`, with front matter validated by `src/lib/policies.ts`.
- `/policies` lists them; `/policies/[slug]` renders one; an unknown slug is a 404.
- `content/policies/CLAUDE.md` says how to add one. (Day 4 replaced this ticket's original scope, search, which moved to WB-21.)

### WB-21 Search requests · S · Done

- `/requests` has a search box that sets `?q=`; the list shows requests whose title or details contain it, case-insensitively.
- An empty search shows every request.
- Search works together with the team and status filters (WB-14).

### WB-16 Assign a request to a person · M · Done · Figma: _Requests / Detail_

- A request has an optional `assignee` (a name, trimmed, up to 80 chars).
- The detail page lets you set or clear the assignee; the list shows it in its own column.

### WB-17 Activity log on a request · M · Figma: _Requests / Detail_

- Each change to a request (created, status changed, assigned) is recorded with its time.
- The detail page lists the activity newest first.

## Day 5

### WB-18 Persist requests in a database · M · Done (pulled forward to Day 3)

- Requests are stored in a hosted database (Upstash Redis) instead of memory, behind the same `createRequest` / `listRequests` functions.
- Requests survive a redeploy; the connection string is read only in `src/lib/config.ts` and named in `.env.example`.
- Existing tests pass against an in-memory implementation of the same interface.

### WB-19 Draft a request with AI · M · Figma: [Requests / New](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=3-2)

- On the intake form, a "Draft with AI" button turns one sentence into a suggested title, details, team and priority.
- The suggestion fills the form for review; nothing is saved until the user submits.
- The model's output is validated with the request schema; invalid output shows an error and leaves the form unchanged.

### WB-20 Overview chart of requests per team · S · Done · Figma: [Admin / Overview](https://www.figma.com/design/Rq9XYjHXGSdrasPa8429wg?node-id=4-2)

- The admin overview shows a bar chart of open requests per team.
- Teams with no open requests show as zero.

## Day 6

### WB-22 Conversation core: streaming CLI chatbot · M

- `pnpm chat` holds a streaming conversation; `--provider`, `--model`, `--effort`, `--temperature` and `--max-tokens` set the call.
- `/model openai gpt-5.4-mini` continues the same conversation on the other provider; `/system`, `/help` and `/exit` work.
- `/cost` reports tokens and dollars, pricing each turn by the model that answered, and names any unpriced model.
- The system prompt (under 200 words) declines unsourced limits and colleagues' personal details, and names a team to ask.
- `pnpm test` stays offline; `pnpm test:live` passes on the small model for under $0.01.
