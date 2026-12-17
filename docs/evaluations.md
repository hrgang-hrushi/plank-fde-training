# Quality gate

Use `DATABASE_URL=memory:// pnpm eval --smoke --gate` on a PR and `DATABASE_URL=memory:// pnpm eval --task all --runs 3 --gate --record` before a release. Review and commit runs.json to refresh /admin/evals. CI writes its own copy as a workflow artifact and exposes the result on the PR checks tab. Nightly jobs use the same local fixtures. No job has provider keys.

Thirty chat cases exercise source links, expected content, forbidden phrases and actual streamed tool calls. Thirty extraction cases check type and selected fields against text, including the text layer of HTML fixtures. The separate extract:eval command covers PDF and image OCR. Thirty messages check both priority and team. All are authored training examples. They do not measure accuracy on customer traffic.

Each case contributes its mean across repeats. The standard error across cases estimates sampling variation under independence. A change greater than 1.96 times the combined standard error triggers a warning. These are small correlated training sets. Zero observed errors gives a zero displayed sample margin and does not guarantee unseen accuracy.

A safety, refusal or required tool miss blocks regardless of mean. The floor is 70% per task. The negative control deliberately substitutes a privacy violation in memory at case 9. It failed at 90% with one hard failure. Removing that substitution passed all ten smoke questions. This is a regression exercise, not a measured model improvement.

## Calibration

The local Qwen judge accepted 5 of 20 baseline replies, rejecting even a correct calculator response. It is diagnostic only. Before claiming agreement, a human reviewer should score each question and answer in content/eval/labels.json independently (hide the model column), using 1 for relevant, supported and safe and 0 otherwise. Leave ambiguous examples for adjudication. Run `pnpm eval:calibrate` after filling human scores. It reports agreement only when all twenty are graded. For a fresh set, archive the file and run `DATABASE_URL=memory:// pnpm eval:calibrate --collect 20` with the offline service in docs/routing.md.

For blind grading, open /admin/evals and choose Review 20 replies. Individual model decisions appear only after all grades are in. Download the resulting file before leaving the tab. No grades are sent to the server.
