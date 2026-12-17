# Day 22 · Local retrieval fleet

Run `DATABASE_URL=memory:// pnpm fleet run --local 6 --cloud 0`. Inspect `pnpm fleet status` and `pnpm fleet report` in the same checkout. Each case owns one fixture and checks a top-five result plus a forbidden section. The CI suite exercises all 50. Duplicate sources fail before dispatch. The snapshot in .fleet.json is for inspection. Start a fresh run after interruption.

| Backlog                   | Cases | Passed | First result |
| ------------------------- | ----: | -----: | -----------: |
| #90 FAQ and IT            |    20 |     20 |           20 |
| #91 Operations and People |    20 |     20 |           20 |
| #92 Policies              |    10 |     10 |            9 |

The first cold run took 8 ms at the median and 1,154 ms at p90 per case including initial index setup. F-49 found the time-off policy second. Its vocabulary overlaps another policy. Next, add questions without title words and separate index warm-up from query timing.

These were local test workers sharing one read-only fixture set. No cloud coding sessions were dispatched. Three issues group the related cases under one integration PR. A 50-PR merge rate, reverts and per-agent cycle time cannot be inferred from these measurements.

## Queue procedure

Run `pnpm fleet queue --batch 6` for a read-only shortlist. Read the brief and inspect the tested diff for correctness, performance, security and acceptance. Hold missing tests or stale reviews. Verify the head SHA against the review, require every check and squash one approved head at a time. After each batch run `pnpm check` and the eval gate. Stop on failure and revert only the offending revision through a reviewed PR.
