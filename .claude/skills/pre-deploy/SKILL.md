---
name: pre-deploy
description: Run the quick pre-deploy checks (types, tests, console.log, env vars) and report pass or fail. Lint, formatting and the build are covered by pnpm check, which CI runs on every pull request.
disable-model-invocation: true
allowed-tools: Bash(pnpm typecheck:*), Bash(pnpm test:*), Bash(grep:*), Bash(node:*)
---

## Type check

!`pnpm typecheck 2>&1 && echo "TYPECHECK PASSED" || echo "TYPECHECK FAILED"`

## Tests

!`pnpm test 2>&1 && echo "TESTS PASSED" || echo "TESTS FAILED"`

## console.log in src/

!`grep -rn "console\.log" src || echo "NONE FOUND"`

## Environment variables named in .env.example

!`node -e 'const fs=require("fs");if(fs.existsSync(".env.local"))process.loadEnvFile(".env.local");const src=fs.existsSync(".env.example")?fs.readFileSync(".env.example","utf8"):"";const names=src.split("\n").map(l=>l.trim()).filter(l=>/^[A-Z_][A-Z0-9_]*=/.test(l)).map(l=>l.split("=")[0]);const missing=names.filter(n=>!process.env[n]);console.log("required: "+(names.join(", ")||"(none)"));console.log("missing: "+(missing.join(", ")||"(none)"))'`

## Your task

Using only the output above, reply with a Markdown table with columns Check, Result (PASS or FAIL) and Detail (one short line), one row each for: Type check, Tests, console.log, Environment variables. A check fails on any error, failing test, any `console.log` match, or any missing variable. Then one line: `Verdict: PRE-DEPLOY CHECKS PASS (lint, format and build: pnpm check / CI)` if all pass, otherwise `Verdict: NOT READY` followed by what to fix. Nothing else. Do not run any tools.
