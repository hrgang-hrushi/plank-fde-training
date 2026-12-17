# Unified integration data

Ticket, contact and deal records have a source revision, provider payload and canonical fields. The GitHub mapping retains only the selected issue fields. Email casing and phone formatting are normalized. Large deals are flagged at 10,000 in currency units, and invoice language wins over refund language for ticket routing. The audit records the ordered rules when a revision is applied.

Set WORKBOT_TICKET_PRINCIPAL to a trusted local admin principal for imports. Run pnpm ticket:sync pull fixture.json to ingest issue records. Replay the same array with reconcile to identify revisions missed by an earlier import. Use webhook to exercise event ordering with a local payload. Updates and audit writes are atomic. Readers see freshness and the normalized data without the raw snapshot. For “Who handles a customer's invoice?” the applied team is Finance.

This adapter accepts local fixtures. Provider cursor persistence, live webhook registration, scheduled reconciliation, automatic refresh and cache telemetry are deployment work.
