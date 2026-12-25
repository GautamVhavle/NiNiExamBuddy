---
name: "Backend conventions"
description: "Conventions for Vercel Functions (TypeScript) using Hono and LangChain.js"
applyTo: "api/**/*.ts,server/**/*.ts"
---

# API / backend conventions

- **Runtime:** Vercel Functions on the Node.js runtime. Every file in root `api/` becomes a separate function — keep shared logic, prompts, schemas, LangChain chains, and DB clients in `server/` and import them from `api/` entrypoints.
- **Routing:** for multiple routes, prefer one Hono app (Web-standard) exported from a single entry, e.g. `api/index.ts` (`export default app`) with rewrites in `vercel.json`. Native single-file handlers use Web-standard signatures (`export function GET(request: Request)`).
- **Streaming:** return a Web `ReadableStream` response for LLM output with the right `Content-Type`; handle client aborts.
- **Serverless rules:** no durable user state in function memory (ephemeral bounded rate-limit counters are allowed defense-in-depth); no background work after the response unless using `waitUntil`; respect Vercel limits (250 MB uncompressed bundle, 300s max duration on Hobby); bundle only the provider packages you need.
- **Boundary:** protected JSON routes go through `parseProtectedJson` (`server/http/route-kit.ts`: guard → Auth0 → rate limit → bounded body → zod); shared provider error/timeout helpers live in `server/ai/upstream.ts`. Keep security headers and `Cache-Control: no-store` on API responses.
- **Secrets:** read from `process.env` only (e.g. `OPENAI_API_KEY`, `LANGSMITH_API_KEY`); never expose them to the frontend or `VITE_*` variables. Validate all input at the boundary with zod (or equivalent) and return safe, typed JSON errors.
- **LangChain.js:** before writing LangChain/LangGraph code, consult the `langchain-build-agent` skill and the `langchain-docs` / `langchain-reference` MCP servers to avoid outdated APIs. Enable LangSmith tracing via environment variables when needed.
- **Prompts & context:** anything under `server/ai/**` follows [`docs/ai-engineering.md`](../../docs/ai-engineering.md) and `ai.instructions.md` (layer order, budgets, compaction, memory safety, `PROMPT_VERSION`).
- **Persistence:** none on the server. The client owns chats, documents and memory (IndexedDB) and sends a budgeted context with each request; never keep durable user state in function memory (only the bounded ephemeral rate-limit counters above). If server storage is ever added (with user approval), it must be external (e.g. Postgres/Neon, Redis).
- Verify changes with `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`. Unit tests use `node:test` via `tsx` under `server/__tests__/` and `shared/__tests__/`; CI runs the full gate.
