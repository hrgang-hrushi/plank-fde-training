# WorkBot at the end of Week 4

WorkBot turns employee questions and documents into assigned requests. The deployed training site uses rules and retrieval by default. The most important boundary is publication. A pending inbox record belongs to one anonymous browser. A filed ticket is public, including extracted fields, reports and recording text. Use synthetic data.

```mermaid
flowchart LR
  Web[Browser, microphone and clips] --> App[Next.js on Vercel]
  API[HTTP clients] --> App
  CLI[Terminal commands] --> Lib[TypeScript services]
  App --> Lib
  Web --> OCR[Web Speech and Tesseract.js]
  OCR -->|transcript or labels| App
  CLI --> Native[ffmpeg, Poppler and Tesseract]
  Lib --> DB[(Postgres or local PGlite)]
  Lib --> Docs[Markdown knowledge base]
  Lib -->|opt in| Models[Anthropic or OpenAI]
  Lib -->|guarded HTTP| Public[Public pages]
  App -->|optional events| Jobs[Inngest]
  Jobs -->|signed callbacks| App
  App -->|optional events| Metrics[PostHog]
```

## What decides the next action

| Component        | Pattern and model                                           | Tools                                                       | Stopping condition                               |
| ---------------- | ----------------------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------ |
| Web chat         | Local dispatch or AI SDK tool loop with configured provider | Calculator, scoped knowledge and public URL reader          | Answer or eight steps on provider path           |
| Investigator     | Local planner or injected model                             | Find, list, read, grep and arithmetic                       | Answer, 15 steps, 60 seconds or $0.10 by default |
| Policy explainer | Research, write, edit with local stages                     | Policy passages and citation checks                         | Acceptance or two revisions                      |
| Ticket analyst   | Coordinator with bounded research                           | Investigator and optional browser reader with text fallback | Findings filed or agent budget reached           |
| Voice intake     | State machine and fixed follow-up                           | Browser speech or text, intake                              | File, stop or retry                              |
| Extraction       | Classifier and typed parser, optional model adapter         | Zod, OCR and PDF text                                       | Valid record or three model attempts             |

A calculator needs one operation. Investigation needs a loop because a passage can point to another document. For explanation, the next task is always known, so a fixed sequence gives the editor a predictable chance to flag unsupported claims. The analyst delegates only when another source can add evidence. Voice interruption must cancel speech immediately, so the browser handles it. A durable database transition controls approval even if a worker repeats a call.

## Data and two request paths

1. Markdown in Git keeps policy changes reviewable. The chunks table supports full-text lookup.
2. Postgres holds requests, reports, structured documents and sampled recording text. Local development uses PGlite.
3. A visitor cookie scopes memories and inbox rows. It provides continuity without establishing identity.
4. The inbox clears source text after extraction. Notifications are internal outbox rows.
5. Traces keep hashed identifiers, versions, counts, time and cost. They omit chat text.

**Chat.** The route bounds the body and validates messages before checking the five-minute quota. It assigns a stable prompt bucket and compacts context with memory. Local rules can cite policy text or escalate. Provider mode can stream tool calls and answers. The response updates telemetry and eligible memory facts. The CLI provider path bypasses the web middleware.

**Document.** Direct filing accepts text, a public URL or a searchable PDF. The upload component also runs OCR on images. The separate batch inbox accepts up to ten text files. Each receives a UUID before extraction. Uncertain fields pause that row for correction. An approval validates the edited record, then reuses the same UUID for the ticket and document. A replay after the insert cannot create a second ticket. Rejection and expiry end without publication. An outbox entry records success.

## Decisions and limits

| Need        | Choice                                       | Reason and tradeoff                                                                                                              |
| ----------- | -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Delivery    | Next.js routes and Server Actions            | One deployment for UI and API. Large uploads need client processing or separate storage.                                         |
| Search      | Postgres full-text and scoped files          | No embedding bill. Paraphrases may miss lexical matches.                                                                         |
| Media       | Browser OCR and native CLI                   | No hosted vision bill. Unlabeled actions are invisible to OCR. Speech services depend on browser support and may use its vendor. |
| Durability  | Conditional SQL updates and optional Inngest | Database recovery works without keys. Scheduled work needs a signed connection.                                                  |
| Observation | Postgres traces and offline tests            | Easy to inspect and inexpensive. Phrase checks miss semantic errors that a human might catch.                                    |

Chat permits 20 calls per visitor per five minutes. Anonymous API clients without a cookie share a bucket. The signed workflow retries three times, reminds after one day and expires after three. Without keys, an operator runs recovery and reminders from the inbox. The dashboard reports unpriced calls separately. A known limitation is that cancelled streams can end before the last usage record arrives.

Before real employee use, add authenticated accounts, team authorization, retention and deletion rules, and private storage. The app has no general provider failover, circuit breaker, shared answer cache or complete searchable voice transcript archive. Browser identity alone cannot prevent quota resets. Test these controls before taking real customer data.

[Proposed support platform](design/brief-a.md)

## Framework choice

For multi-step policy research, use LangGraph when interruption recovery matters. It exposes the saved finding and makes control flow testable. The comparison uses an in-memory checkpointer, which must be replaced for process-level recovery. Existing chat stays on the lightweight local path. See [measurements](frameworks.md).
