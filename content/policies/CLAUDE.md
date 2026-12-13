# Company policies (`content/policies/`)

Loaded when you read or edit a file in this folder. Each `.md` file here is one policy, shown at `/policies/<file name>`. `src/lib/policies.ts` reads and validates them; `pnpm test` fails on any invalid file, naming it.

## Adding a policy

1. Name the file in lowercase-kebab-case: `parental-leave.md` becomes `/policies/parental-leave`. The file name is the slug, so don't rename a published policy; links to it would break.
2. Start with this front matter. All 4 fields are required:

   ```yaml
   ---
   title: Parental leave
   summary: One sentence that says what the policy covers.
   team: people
   updated: 2026-12-13
   ---
   ```

   - `team` is the team that owns the policy, one of `operations`, `finance`, `support`, `engineering`, `people` (`TEAMS` in `src/lib/requests/schema.ts`).
   - `updated` is the date of the last real change, as `YYYY-MM-DD`. It must be a real date: `2026-02-30` fails.

3. Write the body in Markdown. Start sections at `##`, because the page renders `title` as the `#` heading. Raw HTML is not rendered, so use Markdown only.
4. Add the slug to `PUBLISHED` in `src/lib/policies.test.ts`, in alphabetical order. That list is how a deleted or renamed policy gets caught.
5. Run `pnpm test`. It loads every file here, so a mistake fails there and not in production.

## Writing style

- Write for an employee with a question. Lead each section with the rule, then the details.
- Put amounts, limits and deadlines in **bold**, and give the number, not "a reasonable amount".
- Make ranges exclusive at their boundaries: "up to $1,000", then "over $1,000, up to $10,000". Never use "$1,000 to $10,000" next to "up to $1,000".
- Say who to ask, by team, when the policy doesn't answer the question.

Every `.md` file here is loaded as a policy except this `CLAUDE.md`, which the loader skips by name.
