# ADR · Keep one WorkBot runtime

Browser, CLI and integration callbacks feed a single Next.js application. Postgres stores tickets, memory, traces and the document inbox. PGlite supplies the same SQL on developer machines. Markdown remains the knowledge source, with a Postgres full-text index. Inngest can schedule inbox reminders and trace checks. The site workspace is a marketing surface. No runtime service is added by this decision.

| Audit                                               | Score   | Observed cost                                                            |
| --------------------------------------------------- | ------- | ------------------------------------------------------------------------ |
| One deployable app                                  | Pass    | One WorkBot build and database bootstrap                                 |
| Typed relational fields and JSONB for variable data | Pass    | Documents and recording frames already use JSONB                         |
| Shared tool boundaries                              | Partial | A policy-fetch change reached both policies and the legacy tool          |
| Flat HTTP adapters                                  | Partial | Chat and page generation each buffered and parsed requests independently |
| Behavior from config                                | Partial | Provider routes are configured. Tenant behavior is the next migration    |

Both routes now share a size-aware parser. A byte limit applies before buffering the entire request, including bodies without a Content-Length. Two parser implementations became one. The legacy policy tool now uses the same cached accessor as the policy page. Two policy access paths became one. Runtime deploy units stayed at one. A parser policy change now touches one implementation file instead of two. Policy result fields still originate in the same schema. No elapsed field-change time was measured.

Keep new integrations behind typed tools and canonical Postgres records. Introduce a separate worker only when its scaling or failure requirements diverge from the web runtime.
