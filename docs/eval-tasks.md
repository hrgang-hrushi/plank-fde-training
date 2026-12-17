# Release evaluation briefs

## F-51 · #97

Run the 18-case smoke subset on each PR and the full 90-case suite nightly. Prove that a changed refusal fails above 70%. No hosted model credentials or write token in CI. Check .github/workflows/eval.yml and src/lib/eval-suite.test.ts.

## F-52 · #98

Show recorded scores, margins, failovers and the framework and fleet results on /admin/evals. Keep raw answers out of the public page. Check the page against committed scores and mark human agreement pending until twenty independent scores exist.
