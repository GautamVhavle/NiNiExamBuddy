# NiNiExamBuddy — Copilot Instructions

## Product intent

NiNiExamBuddy is a **Hinglish, sarcastic-but-kind study buddy for Gen Z students** — "Padhai, but make it a roast." People should laugh and learn, and come back because learning here feels fluid, personal and a little addictive. Every decision optimises for:

- **Teaching that sticks:** concepts broken down step by step with desi analogies from the learner's own interests, mnemonics and one check question (the "NiNi Ladder").
- **Personal:** a learner "soul" (from the first-run *Pehle intro*) plus transparent long-term memory, shared by every character.
- **Fluid & delightful:** instant feedback on every action, physical micro-interactions (sticky-note slap, highlighter swipe, stamps), celebratory progress — never guilt-tripping.
- **Consistent "Rough Copy" aesthetic** across every screen, on phones first. Distinctive, never templated.
- **All UI copy in Hinglish (Roman script).** Sarcasm targets concepts and exams, never the learner.

## Companion guides (read before coding in their area)

- [`docs/design-system.md`](../docs/design-system.md) — tokens, motion system, signature interactions, layout primitives, unbreakable-layout rules, component inventory, screen specs, kitchen sink. Mandatory for `src/**`.
- [`docs/ai-elements.md`](../docs/ai-elements.md) — **mandatory** AI Elements / shadcn composition for every chat surface; upstream docs vendored in `docs/vendor/shadcn/`.
- [`docs/copy-deck.md`](../docs/copy-deck.md) — the interface humour system and every screen's Hinglish copy.
- [`docs/ai-engineering.md`](../docs/ai-engineering.md) — context architecture, token budgets, compaction, soul & long-term memory, retrieval, model routing, exact prompts and characters. Mandatory for `server/ai/**` and client context code.

## Current phase

- **Launched — all 10 phases implemented** — [`PLAN.md`](../PLAN.md) is fully ticked (Tasks 1.1–10.4) and live at <https://niniexambuddy.vercel.app>, with `OPENCODE_API_KEY` / `OPENCODE_BASE_URL` configured in Vercel Production + Preview. Production was verified on mobile 390×844: onboarding → welcome, chat with reasoning, photo vision, PDF citation, memory chip, quiz, progress, theme switch and backup export. `PLAN.md` remains the source of truth for what shipped: product spec (§0), constraints (§1), design direction (§3), architecture (§4) and asset prompts (Appendix A).
- **Follow-ups:** the `Follow-ups` list at the end of `PLAN.md` tracks optional polish and known nits. Start new work from that list or from new user/issue requests — do not invent new features or expand scope on your own.
- **Verification:** `npm run typecheck && npm run lint && npm test && npm run build && npm run check:readme`, plus the manual prompt smoke checks (`scripts/smoke-chat.ts`, `scripts/smoke-studio.ts`, not test suites) and screen checks under `vercel dev`. Unit tests use Node's built-in runner via `tsx` under `server/__tests__/` and `shared/__tests__/`; CI (`.github/workflows/ci.yml`) runs them on pushes/PRs.

## Tech stack

- **Frontend:** React 19, Vite 8, TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`), shadcn/ui, Motion (Framer Motion successor).
- **Backend:** Vercel Functions in TypeScript under `api/` (Node.js runtime, Fluid Compute). Use Hono for routing/middleware once the API grows past a single handler.
- **AI/LLM:** LangChain.js (LangChain 1.x, LangGraph when needed), LangSmith for tracing. Verify current APIs with the `langchain-build-agent` skill and the LangChain MCP servers before writing code.
- **Deploy:** Vercel project `niniexambuddy` (`https://niniexambuddy.vercel.app`), connected to GitHub repo `GautamVhavle/NiNiExamBuddy`; pushes to `main` auto-deploy.
- **Database/auth:** None by design — the app is local-first (IndexedDB via Dexie in the browser; settings in `localStorage`). Confirm with the user before adding a database, ORM, or auth library.

## Commands

- `vercel dev` — full stack locally (Vite dev server + `/api` functions). Use for any API work.
- `npm run dev` — frontend only; `/api` routes will not exist.
- `npm run typecheck` — `tsc -b` across the app, node, and api tsconfigs.
- `npm run lint` — oxlint.
- `npm run build` — typecheck + production build.
- `npx shadcn@latest add <component>` — add shadcn/ui components (once shadcn is initialized).

## Repository layout

- `src/` — React frontend (components, hooks, lib).
- `api/` — Vercel Functions. **Every file in root `api/` becomes a separate function**, so keep shared server code (LangChain chains, prompts, schemas, DB clients) outside `api/`, e.g. in `server/`, and import it from `api/` entrypoints.
- `.github/copilot-instructions.md` — repo-wide guidance (this file).
- `.github/instructions/*.instructions.md` — file-scoped rules (see `frontend.instructions.md`, `api.instructions.md`).
- `.github/skills/` — project Agent Skills (also reachable through the `.agents/skills` symlink for other agents). Invoke the relevant skill whenever its description matches; don't reinvent what a skill already covers.
- `.mcp.json` — MCP servers available to Copilot: `context7`, `langchain-docs`, `langchain-reference`.

## Architecture rules

- Favor **deep modules** with small interfaces and clean seams (see the `codebase-design` skill). Keep files focused; split by responsibility, not by technical layer.
- Serverless constraints: functions are stateless per invocation — never keep chat state in function memory (the browser owns all data and sends the context each request); stream long LLM responses from the function; stay within Vercel limits (250 MB uncompressed bundle, 300s max duration on Hobby); keep secrets server-side in `process.env` only, never `VITE_*`.
- Validate inputs at the API boundary; return typed JSON errors; never leak stack traces.
- TypeScript strict everywhere; avoid `any`; use `import type`; match existing code style (no semicolons, single quotes).
- Verify changes with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before finishing; add focused unit tests for boundary/security helpers.
- **README stays in sync.** `README.md` is a product surface: any change to user-facing features, screens, routes, characters, themes, shortcuts, scripts, env vars, stack dependencies or architecture must update `README.md` (and affected `docs/assets/readme` art) in the same change. Run `npm run check:readme`; run `npm run sync:readme` when personas or key package versions change. Section source map and art refresh steps: [`docs/README-MAINTENANCE.md`](../docs/README-MAINTENANCE.md). Never add em dashes to README.

## Skills and docs map

- **UI / design:** `shadcn`, `ui-ux-pro-max`, plus globally installed `frontend-design`, `tailwind-design-system`, `web-design-guidelines`.
- **Motion / interaction:** `motion-framer`, `framer-motion-animator`, `animate`, `emil-design-eng`, `review-animations`, `improve-animations`, `choreograph`, `gestures`, `mobile-native`, `pick-ui-library`, `apple-design`.
- **AI / LangChain:** `langchain-build-agent`, `langchain-architecture`, `langchain-agent-tracing`, `prompt-engineering-patterns`, `rag-implementation`.
- **Backend:** `hono`, `api-design-principles`, `deploy-to-vercel`.
- **Frontend quality:** `vercel-react-best-practices`, `vercel-composition-patterns`, `react-state-management`.
- **Planning / architecture / process:** `brainstorming` before creative or feature work with an unclear spec; `writing-plans` + `executing-plans` for multi-step work; `codebase-design`, `domain-modeling`, `improve-codebase-architecture`, `diagnosing-bugs`, `research`, `code-review`, `implement`, `to-spec`, `to-tickets`, `grill-with-docs`, `verification-before-completion`, `writing-for-agents`.
- **Documentation:** use the LangChain MCP servers (`langchain-docs`, `langchain-reference`) for LangChain/LangGraph/LangSmith APIs, and Context7 for Vercel, Hono, shadcn/ui, Tailwind, React, and Motion. Don't rely on memory for fast-moving APIs.
