# From issue to release

Start with the engineering issue form. Choose one observable outcome and a failing test. Read AGENTS.md, the brain index and the closest package rules. Bind the task to a branch and list its owned paths. Use synthetic inputs. Avoid reading credentials and running destructive commands. Tool permissions are defense in depth and cannot prevent arbitrary shell access to local files.

Claude Code imports the root policy and has native skill files. Codex follows nested AGENTS.md and the shared skills link. OpenCode uses generated command files, so an outdated copy can drift. After a skill or server change run `pnpm sync:commands` and inspect the diff. Run `node scripts/sync-commands.mjs --check` to compare without a model.

Run the targeted test, then `pnpm check`. Link the issue, evidence and safe session reference in the PR. Check the actual diff for correctness, security, performance and missing criteria. Squash only the tested head after CI passes. Verify the deployed SHA before recording completion.

Local inspection found Claude Code 2.1.349, Codex CLI 0.162.1 and OpenCode 1.19.3. The main maintenance difference is configuration discovery. Codex and Claude share the skill directory, while OpenCode needs regeneration. This pass used one implementation session and offline configuration checks. No hosted sessions or comparative speed measurements were run.
