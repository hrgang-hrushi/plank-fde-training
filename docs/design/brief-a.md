# Which support tickets can we safely answer today?

Brief A · Decision memo for the founder · A proposed pilot using patterns from [WorkBot](../architecture.md)

## 1. Architecture

The store handles 10,000 support tickets daily. Its target is 8,000 automatic responses while maintaining quality. Measure both **automatic first responses** and **resolutions without human intervention or a reopen within 72 hours** as fractions of all inbound tickets. An acknowledgement never counts as a resolution. Record baseline satisfaction, error, reopen and handle-time distributions by intent before launch.

```mermaid
flowchart TD
  A[Existing help desk and agent UI] -->|signed event| B[Verify, deduplicate, redact]
  B --> C[(Postgres case ledger)]
  B --> D[Durable workflow]
  D --> E[Classify intent and risk]
  E -->|single low risk intent| F[Retrieve evidence]
  F --> G[Read only order and catalog APIs]
  F --> H[Published knowledge index]
  G --> I[Draft with citations]
  H --> I
  I --> J{Rules and evidence pass?}
  J -->|yes| K[Idempotent reply outbox]
  K --> A
  E -->|high risk or ambiguous| L[Human review queue]
  J -->|no| L
  L --> A
  L --> M[Redacted corrections and evaluations]
  M -->|approved updates| H
  D --> C
```

**Resolve.** Verify the webhook signature, timestamp and event ID. Persist a job before acknowledging it. For “Where is my parcel?” authenticate the customer and bind the order to their account in code. Read the current carrier event, render its date in the customer's timezone and cite the order link. If the carrier has no delivery estimate, omit it. Recheck the ticket revision before sending so a late worker cannot overwrite a human reply.

**Escalate.** Direct complaints, refunds, missing evidence, mixed requests, identity mismatches and exceptions to staff. A reviewer sees the evidence, missing facts, history and draft in the current help desk. Only the human can authorize money movement. The model has no refund tool. The reply outbox uses a unique ticket, revision and action key. Reconcile ambiguous timeouts against the help desk before retrying.

**Learn.** Sample 5% of automatic replies and all disputed outcomes for staff review. Redact edits, label the error, add a regression example and assign a policy owner. Publish a new prompt or document only after replay and review. Never train directly on incoming instructions.

| Agent               | Pattern and planned model            | Read access                             | Hard stop                                                    |
| ------------------- | ------------------------------------ | --------------------------------------- | ------------------------------------------------------------ |
| Router              | Small structured classifier          | Redacted message and intent list        | One call. Unknown category goes to staff.                    |
| Evidence selector   | Small query planner with typed tools | Bound order, catalog, approved policies | One planning call, three reads, two seconds per read         |
| Reply writer        | Small grounded draft                 | Selected passages and trusted fields    | One draft. No write permission.                              |
| Exception assistant | Larger model for staff drafts        | Same scoped sources and case history    | Four calls total on the alternate path. Always needs review. |

These are alternative cost paths. For capacity planning charge the entire complex route at the larger rate, including classification. Validate schema, cited IDs and amounts in code. Start with auto-send disabled. Consider a category only when its sampled accuracy and confidence calibration support the risk threshold. A model's own score alone cannot open the gate.

**Build and buy.** Keep the help desk as the source of customer history, the order service as the source of shipment truth and the catalog as the source of product facts. Use Next.js and TypeScript for the adapter and operator view, Zod for contracts, Postgres for deduplication and decisions, and a managed workflow engine for retries and waits. Store references and policy versions instead of copies of full orders. Encrypt short-lived drafts, delete them after seven days and retain redacted metrics for 90 days subject to agreement. Scope every row and tool by tenant.

Own authorization, evidence selection, the evaluation set and the release gate because mistakes determine customer trust. Reuse a workflow engine to avoid maintaining leases and timers. A queue alone costs less but needs a recovery worker. Start with indexed keyword search for product IDs. Add semantic retrieval only if labeled misses justify its cost. Benchmark a local model first. Switching to hosted inference would require separate data and spending approval.

**Capacity and budget.** 10,000 ÷ 1,440 gives 6.94 cases per minute. At five times average, plan for 35 per minute and 112 model calls per minute at a 3.2-call mean. At four seconds per call, eight concurrent slots just cover the peak. Load-test 16 and cap concurrency below upstream quotas. After two transient read retries with jitter, hand off. Open a circuit after five consecutive failures, probe after one minute and return backlog older than five minutes to staff.

The following are illustrative planning inputs in USD, independent of vendor quotes. No inference was purchased for this exercise.

| Route   | Tickets/day | Calls × input/output tokens per ticket | Assumed USD per million input/output | Daily cost |
| ------- | ----------: | -------------------------------------- | ------------------------------------ | ---------: |
| Routine |       8,000 | 3 × 2,000/300                          | 0.50 / 2.00                          |     $38.40 |
| Complex |       2,000 | 4 × 3,000/500                          | 1.50 / 6.00                          |     $60.00 |
| Total   |      10,000 | 32,000 calls                           |                                      |     $98.40 |

Allow 25% retry headroom and $27/day for infrastructure, giving $150/day or $4,500 per 30 days, excluding staff, setup and existing licenses. Doubling the complex share to 40% raises inference to $148.80/day before headroom. Return to drafts or manual service if spending exceeds the agreed ceiling. With 80% routine traffic, automating 90% of routine tickets reaches only 72% overall. A broader rollout requires new evidence.

## 2. Feature proposal

| Rank | Feature                               | Impact | Effort | Delivery and decision                                            |
| ---- | ------------------------------------- | ------ | ------ | ---------------------------------------------------------------- |
| 1    | Intent routing                        | High   | Small  | Week 1. Compare routing time and reassignment with baseline.     |
| 2    | Source-linked order and policy drafts | High   | Medium | Week 2. Measure accepted drafts and minutes saved.               |
| 3    | Human review and replay gate          | High   | Medium | Week 3. Demonstrate full rollback and zero unauthorized actions. |
| 4    | Limited automatic order replies       | High   | Large  | Week 4. Start at 5% of eligible traffic if gates pass.           |
| 5    | Correction and coverage report        | Medium | Medium | Week 5. Rank next categories by volume and avoidable errors.     |

The first three features form the MVP. Assume two engineers, one support lead and access in week one. Replay at least 500 representative tickets per proposed automatic category with at least 99% factual accuracy and no privacy or authorization errors. Maintain a concurrent human control. Stop on any critical error, a reopen increase above one percentage point or a satisfaction decline above two points on a 100-point scale. Hold expansion if the sample is too small. Restore draft-only mode with one switch and drain pending sends to staff.

## 3. Five-minute founder pitch

### 0:00–0:40 · The queue (40 seconds)

Your team gets ten thousand tickets every day. If we can answer eight out of ten automatically, two thousand still need a person. I want those two thousand to get more attention. Think of a customer whose parcel is late and another whose parcel arrived broken. Both may type the same order number. One wants a tracking update. The other needs someone empowered to make a decision. Our first job is telling those two requests apart.

### 0:40–1:30 · One customer (50 seconds)

Imagine Maya asks where her order is. Today an agent opens a second screen, looks up the order, checks the carrier and pastes an answer. The proposed assistant does those reads inside the help desk. It checks that the order belongs to Maya, finds the last confirmed scan and prepares a reply with a tracking link. The agent sees the same scan next to the draft. If the carrier has stopped reporting, the assistant flags the gap. Maya never gets a made-up delivery date. We can measure the minutes saved by comparing similar tickets handled with and without that draft.

### 1:30–2:20 · Where a person takes over (50 seconds)

Now Maya adds that she wants a refund. The draft stops. A person sees the order, the policy and what Maya already told us. She does not have to start over. The assistant has no way to issue money. Even a persuasive email cannot give it that permission. And if the warehouse system goes down, we keep the ticket and route it back to your team. Your staff keep working in the software they already know. We will review corrections every week so a confusing returns policy can be fixed once for everybody.

### 2:20–3:10 · What ships (50 seconds)

By Friday of week one, we will show you which questions consume the most time and how often they reach the wrong team. In week two, agents get drafts with sources. Week three gives you a working review queue, a quality report and a switch that stops automatic replies. No customer sees an automatic answer during that pilot. The first candidate for week four is a small share of straightforward shipping questions. We will compare reopened cases and satisfaction against customers served by people. If either slips beyond our agreed limits, we pause expansion.

### 3:10–4:15 · Economics and risk (65 seconds)

At your volume, we average seven tickets a minute. We will test five times that load before launch. Under our planning assumptions, model usage would cost about ninety-eight dollars a day. Allowing for retries and infrastructure brings the working budget to a hundred and fifty dollars daily, before staffing and existing licenses. That is a forecast. We will measure actual cost per resolved ticket before asking for a larger rollout.

There is an important catch in the eighty percent target. If eight thousand tickets are routine and we safely cover nine out of ten of those, we reach seventy-two percent overall. To close the gap, we need to show which additional cases can be handled reliably. We will publish that gap alongside the savings so a faster first reply cannot hide a second complaint.

### 4:15–5:00 · The decision (45 seconds)

I am asking for a three-week pilot, a support lead who can resolve policy questions and read-only access to a test order system, the catalog and approved help articles. Give us a redacted sample that includes the difficult cases your best people remember. At the end of three weeks, we will bring back the drafts your team accepted, the answers they corrected, the time saved and the cost. Then you can decide whether one category is ready for a small live test. Until that decision, your team controls every send.

### Questions to expect

- **Can you guarantee 80%?** No. We can commit to a measured pilot, category gates and a clear accounting of missed coverage.
- **What happens if an order changes?** Recheck the revision immediately before sending and discard stale drafts.
- **How soon can we stop?** Disable the sender immediately and reassign queued messages. Preserve the ledger for review.
- **What would change the price?** More complex cases, longer prompts and retries. Review actual token counts and staff minutes weekly.
