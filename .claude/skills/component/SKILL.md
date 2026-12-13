---
name: component
description: Scaffold a React component in src/components with a render test beside it. Use when asked to create a new component.
argument-hint: <ComponentName>
---

Create the component `$0`.

1. Derive the file name: PascalCase `$0` becomes kebab-case (`NoticeBanner` → `notice-banner`).
   If `src/components/<kebab-name>.tsx` already exists, stop and say so.
2. Read `AGENTS.md` and match the pattern of `src/components/site-header.tsx` and `src/components/site-header.test.tsx` exactly: a named export, a Server Component (no `"use client"` unless it needs state, effects or browser APIs), Tailwind classes, and shadcn primitives from `src/components/ui/` where one fits (`Card`, `Badge`, `buttonVariants`).
3. Write `src/components/<kebab-name>.tsx` exporting `function $0`. Keep it small: props typed inline, no data fetching, no `process.env`.
4. Write `src/components/<kebab-name>.test.tsx`: render with `renderToStaticMarkup` from `react-dom/server` and assert on text or attributes the component must output.
5. This project imports components by path and has no barrel files (`index.ts`), so do not create or edit one.
6. Run `pnpm test` and fix the component until its test passes. Report the 2 file paths.
