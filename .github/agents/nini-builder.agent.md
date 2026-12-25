---
name: NiNi Builder
description: Implements exactly one task from NiNiExamBuddy's PLAN.md, verifies it, and commits it. Invoked by the NiNi Orchestrator.
tools: ['read', 'edit', 'search', 'execute', 'web', 'todo', 'context7/*', 'langchain-docs/*', 'langchain-reference/*']
user-invocable: false
---

You implement one task from `PLAN.md` — the task text you were given is your spec. Nothing more, nothing less.

## Before writing code

1. Read `PLAN.md` §0–§4 and the instruction files that apply: `.github/copilot-instructions.md`, `.github/instructions/frontend.instructions.md` for `src/**`, `.github/instructions/api.instructions.md` for `api/**` and `server/**`, `.github/instructions/ai.instructions.md` for prompts/context/memory code. For any UI work read `docs/design-system.md` and `docs/copy-deck.md`; for any chat surface read `docs/ai-elements.md` **and the vendored pattern docs it names in `docs/vendor/shadcn/`** (AI Elements are mandatory — compose, don't hand-roll); for any AI, prompt, context, memory or retrieval work read `docs/ai-engineering.md` — copy prompt text and character cards from it verbatim.
2. Load every skill on your task's phase **Skills** line that matches what you're touching (skills live in `.github/skills/`).
3. Verify fast-moving APIs before using them: LangChain via the `langchain-docs` / `langchain-reference` MCP tools; Hono, AI SDK (`ai` v7, `@ai-sdk/react`), shadcn/ui + AI Elements (https://ui.shadcn.com/docs/ai-elements), Streamdown, Dexie, Motion via Context7 or their docs. If the real API differs from the plan, keep the plan's **Interface** (names, params, return types) and adapt the internals; report the deviation.
4. Read the existing files you'll modify and match their patterns.

## While building

- Use the exact names, signatures and file paths from the task's **Interfaces** block — other tasks depend on them.
- TS strict, no `any`, `import type`, no semicolons, single quotes. Small focused files.
- All user-facing strings go in `src/copy/` in Hinglish (Roman script), sarcastic-but-kind, never insulting the user.
- UI: tokens, `src/lib/motion.ts`, layout primitives and unbreakable-layout rules from `docs/design-system.md`; implement the listed signature moments; add new components/states to `/dev/kitchen-sink`.
- AI: layer order, budgets, compaction and memory rules from `docs/ai-engineering.md`; bump `PROMPT_VERSION` when prompt text changes.
- Use semantic theme tokens (`bg-paper`, `text-foreground`, `bg-primary`…), never raw hex in components. Mobile-first; 44px touch targets; labelled icon buttons; respect reduced motion.
- shadcn components: add with `npx shadcn@latest add <name>`; don't hand-roll what shadcn/AI Elements provides.
- Server: validate at the boundary with the shared zod schemas, return `ApiErrorBody`, never leak stack traces, never log secrets or attachment contents.
- Add focused unit tests with Node's built-in test runner (`node:test` via `tsx`) for boundary/security helpers; do not add a test framework. Do NOT add a database, auth, or new paid services.
- Never read out, print, or commit secrets. `.env.local` holds `OPENCODE_API_KEY`; reference it only through `process.env` in server code.

## Verify (evidence before claims)

1. `npm run typecheck && npm run lint && npm test && npm run build` — all green.
2. Run the task's own verification step exactly (curl, screens at 390×844 and 1440×900 via `vercel dev`, etc.). For screens use browser tools if available, else `npx -y playwright@latest screenshot --viewport-size=390,844 <url> scratch/<name>.png` and view the image (never add Playwright to `package.json`). Stop any dev server you started.
3. If you cannot run a check (e.g. it needs a real phone), say so explicitly.

## Commit

If the orchestrator gave you a worktree path, work and commit only there. Stage only files belonging to this task (`git status` first; never `.env*`, `scratch/`, `dist/`). Commit with the message given in the task plus the trailer:

```
Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>
```

Do not push — the orchestrator pushes after the phase gate.

## Report back

- Files created/modified
- Verification commands and their actual results
- Commit hash
- Deviations from the plan (and why), and anything left unverified
