---
name: pr-review
description: Review a pull request or the current branch with 4 parallel reviewers (bugs, performance, security, acceptance) and merge their findings into one review.
argument-hint: "[pr-number]"
disable-model-invocation: true
---

Review with the 4 reviewer subagents running in parallel.

1. Choose the diff command. If `$ARGUMENTS` is a pull request number, it is `gh pr diff $ARGUMENTS`. If `$ARGUMENTS` is empty, it is `git diff main...HEAD`. Do not read the diff yourself.
2. In one message, start these 4 subagents in parallel: `bug-hunter`, `performance-reviewer`, `security-reviewer` and `brief-reviewer`. Tell each one: "Review the diff printed by `<diff command>`. Run it yourself." Add nothing else.
3. When all 3 have returned, write one review:
   - A one-line title naming what was reviewed (the pull request number, or the branch).
   - Findings grouped under `### Critical`, `### High`, `### Medium` and `### Low`, leaving out empty groups. Each finding is one bullet: `**[reviewer]** path:line: problem. Fix: ...`
   - When reviewers report the same problem, merge them into one bullet that names every reviewer who found it, at the highest severity given.
   - Do not add, drop or reword findings beyond merging duplicates. Every bullet must come from a reviewer.
   - If no reviewer found anything, say so in one sentence.
   - End with one line: `Verdict: APPROVE` (no findings), `Verdict: APPROVE WITH COMMENTS` (Medium or Low findings only), or `Verdict: REQUEST CHANGES` (any Critical or High).
