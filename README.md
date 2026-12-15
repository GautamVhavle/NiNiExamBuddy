# NiNiExamBuddy

A chatbot platform built with React + Vite + TypeScript + Tailwind CSS, Vercel Functions, Hono, and LangChain.js.

## Setup

```bash
cp .env.example .env.local
# then open .env.local and fill in OPENCODE_API_KEY
```

`.env.local` is gitignored — never commit it or paste the key anywhere else. Only `OPENCODE_API_KEY` needs a real value locally; the other variables in `.env.example` already have safe defaults.

For production and preview deployments, add the key as a Vercel environment variable (run this yourself — agents never handle the raw key):

```bash
vercel env add OPENCODE_API_KEY
```

## Development

```bash
npm install
vercel dev        # Vite frontend + /api functions
# or
npm run dev       # frontend only (API calls will fail)
```

## Build & Checks

```bash
npm run typecheck
npm run lint
npm run build
```

### Prompt smoke check

`scripts/smoke-chat.ts` is a manual, print-only prompt check (not a test suite). It needs `vercel dev` running on port 3000 with `.env.local` loaded:

```bash
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000
# in another terminal:
npx tsx scripts/smoke-chat.ts            # the 8 cases from docs/ai-engineering §12
npx tsx scripts/smoke-chat.ts --matrix   # 6 built-in personas × 3 cases: concept ladder, stress/warm safety, re-explain
```

The matrix prints each reply plus a compact heuristic rubric summary (ladder sections, check question, math format, Hinglish, persona voice hints, safety flags). Bump `PROMPT_VERSION` in `shared/prompt-version.ts` whenever prompt text changes, and re-run the smoke check.

## Project Structure

- `src/` — React frontend (TypeScript)
- `api/` — Vercel Functions (TypeScript). Each file becomes an endpoint, e.g. `api/hello.ts` → `/api/hello`. Keep shared server code in `server/`.
- `.mcp.json` — MCP servers for Copilot (Context7, LangChain docs & reference)

## GitHub Copilot setup

- `.github/copilot-instructions.md` — repo-wide context, stack, commands, architecture rules, and testing policy (tests deferred for now).
- `.github/instructions/` — file-scoped conventions: `frontend.instructions.md` (`src/`), `api.instructions.md` (`api/`, `server/`).
- `.github/skills/` — project Agent Skills (shadcn/ui, UI/UX & motion design, LangChain, Hono, Vercel, architecture & planning). `.agents/skills` is a symlink for cross-agent compatibility; `skills-lock.json` tracks sources.
  - Update: `npx skills update`
  - Restore: `npx skills install`
- `.mcp.json` — Context7 + official LangChain documentation MCP servers.

## Deploy

Pushes to `main` auto-deploy via the Vercel Git integration, or run `vercel --prod`.

## Abuse protection

The API is one stateless function (`api/index.ts`) that wraps the boundary with `readJsonBody` (a 3.8 MB request-body cap, under Vercel's 4.5 MB limit) and zod validation before any model call. Both paid model routes (`POST /api/chat`, `POST /api/quiz`) also require `Content-Type: application/json` (415 otherwise) and reject cross-origin browser requests (`Origin` must match the request host and `Sec-Fetch-Site` must be `same-origin` or `none`; 403 otherwise), so a third-party page cannot spend provider quota with a simple `text/plain` POST. Non-browser callers that send no `Origin`/`Sec-Fetch-Site` (curl, scripts) are still allowed. There is no server database, no auth and no in-memory rate-limit store, so edge abuse protection lives in Vercel's firewall. **Apply these yourself** (agents never touch your Vercel account).

### Rate-limit `/api/*` in Vercel Firewall (recommended: 30 req/min per IP)

Dashboard steps:

1. Open the [Vercel dashboard](https://vercel.com/dashboard) → project **niniexambuddy** → **Firewall** → **Configure** → **+ New Rule**.
2. Name: `Rate limit /api/*`.
3. **If**: **Request Path** → **Starts with** → `/api/`.
4. **Then**: **Rate Limit** → strategy **Fixed Window** → **Time Window** `60` seconds, **Request Limit** `30`, counting key `IP`, exceeded action **Too Many Requests (429)** (or **Log** first while you watch real traffic).
5. **Save Rule** → **Review Changes** → **Publish** (takes effect immediately, no redeploy needed).

CLI equivalent (run `vercel login` and link the project first; `rules add` stages a draft, `publish` makes it live):

```bash
vercel firewall rules add "Rate limit API" \
  --condition '{"type":"path","op":"pre","value":"/api/"}' \
  --action rate_limit \
  --rate-limit-requests 30 \
  --rate-limit-window 60 \
  --rate-limit-keys ip \
  --rate-limit-action rate_limit \
  --rate-limit-algo fixed_window --yes
vercel firewall publish
```

Plan notes (Vercel docs, checked 2026-12): the Hobby plan includes **one** rate-limit rule per project, **Fixed Window** only, IP/JA4 counting keys, and windows from 10 s to 10 min; counters are tracked per region (traffic from multiple regions can slightly exceed the limit in one region). The rule above fits those limits.

### Vercel BotID — not enabled (documented, skipped)

Vercel BotID is an invisible CAPTCHA for high-value endpoints. Current docs (checked 2026-12) do support non-Next.js projects: install the `botid` package, call `initBotId({ protect: [{ path: '/api/chat', method: 'POST' }, { path: '/api/quiz', method: 'POST' }] })` from `botid/client/core` during app initialization, and call `checkBotId()` from `botid/server` in the Node function before handling the request (Basic validation is free on all plans; Deep Analysis is Pro, $1 per 1,000 calls).

It is **not wired in this repo** because:

- It requires adding the `botid` npm dependency (and the client challenge script), and this task freezes `package.json` — no new deps were allowed.
- It only works end-to-end on Vercel deployments, blocks plain `curl`/script traffic to protected routes in production by design, and returns `isBot: false` in local development, so the smoke script would need bypass handling for production testing.
- The rate-limit rule above (plus WAF managed bot rules in the dashboard) already covers the cheap abuse cases for this app's single stateless function.

To enable it later: `npm i botid`, add `initBotId` in the app entry (for both `/api/chat` and `/api/quiz` POST), and call `checkBotId()` in `server/routes/chat.ts` and `server/routes/quiz.ts`, returning a 403 `ApiErrorBody` when `isBot` is true. Reference: <https://vercel.com/docs/botid/get-started>.

## Security headers & CSP

`vercel.json` applies these headers to every route (`source: "/(.*)"`):

| Header | Value |
| --- | --- |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self), microphone=()` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |
| `Content-Security-Policy` | see below |

```
default-src 'self';
script-src 'self' 'sha256-QuZXw1EegyZHsuLV5NLXNZCrIXkF6MKUopUqW1AP2C4=' 'sha256-Z2/iFzh9VMlVkEOar1f/oSHWwQk3ve1qk/C2WdsC4Xk=' 'wasm-unsafe-eval';
script-src-attr 'none';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:;
font-src 'self' data:;
connect-src 'self';
media-src 'self' blob:;
worker-src 'self' blob:;
manifest-src 'self';
object-src 'none';
base-uri 'self';
form-action 'self';
frame-ancestors 'none'
```

Why each piece is needed:

- `script-src` hashes (no `'unsafe-inline'` for scripts): the first hash allows only the inline pre-paint theme script in `index.html`; the second hash is the fixed `@vitejs/plugin-react` refresh preamble that `vercel dev` (Vite dev mode) injects into the HTML locally, so local full-stack dev and HMR keep working (it is not present in production HTML). If you edit the inline theme script in `index.html` or upgrade `@vitejs/plugin-react`, recompute the first hash with:
  ```bash
  node -e "const h=require('fs').readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(h).digest('base64'))"
  ```
  and paste it into `vercel.json`.
- `'wasm-unsafe-eval'`: PDF.js image decoders (JPEG 2000 / JBIG2, bundled by `unpdf`) compile WebAssembly. Without it PDF text extraction still works via slower JS fallbacks. It does **not** allow `eval()`.
- `script-src-attr 'none'`: blocks inline event-handler attributes (`onclick=…`); React attaches handlers through the DOM, so the app needs none.
- `Strict-Transport-Security` (only meaningful over HTTPS), `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin` harden isolation; all app assets and requests are same-origin.
- `style-src 'unsafe-inline'`: KaTeX, mermaid and React inline `style` attributes.
- `img-src data: blob:`: attachment thumbnails, character avatars and image previews are data/blob URLs; `media-src blob:` covers audio/video object URLs.
- `worker-src 'self' blob:`: `browser-image-compression` and `canvas-confetti` spawn blob workers; `unpdf`/PDF.js runs its fake worker in-thread (no network worker); Shiki uses its JavaScript regex engine (no wasm).
- `connect-src 'self'`: the SPA only talks to its own `/api/*` (and action-URL streams).

Notes:

- `vercel dev` applies these headers to `/api/*` and document responses (check with `curl -sI http://localhost:3000/api/health`) and serves the app through Vite's dev server; the React Refresh preamble hash above keeps local dev working. Verify the production build (e.g. a preview deployment) for the clean, preamble-free console.
- Vercel's preview-deployment toolbar (`vercel.live`) is not allowed by this policy; on preview URLs the toolbar is blocked, which is expected. Production has no toolbar.

## Optional LangSmith tracing

Tracing is **off by default** — no env change, no network calls and no behavior change when unset. To enable it (for debugging only):

```bash
# .env.local (local) or Vercel env vars (production) — never commit the key
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=ls__...
LANGSMITH_PROJECT=niniexambuddy   # optional, this is the default
```

`server/tracing.ts` checks `LANGSMITH_TRACING === 'true'` and a non-empty `LANGSMITH_API_KEY` lazily before the first model call, then wires the env vars LangChain JS / LangSmith read (`LANGSMITH_TRACING`, `LANGSMITH_API_KEY`, `LANGSMITH_PROJECT`, plus the legacy `LANGCHAIN_TRACING_V2` / `LANGCHAIN_API_KEY` / `LANGCHAIN_PROJECT` aliases). Every model run is tagged with `purpose`, `tier`, `personaId` and `PROMPT_VERSION` via `sessionCallOptions` in `server/ai/model.ts`. `LANGSMITH_ENDPOINT` is passed through untouched if your workspace is in another region.

Privacy: when tracing is enabled, `server/tracing.ts` defaults `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` (also wired to the legacy `LANGCHAIN_*` aliases), so message text and image data URLs never leave the function — runs, timings, token usage and tags are still recorded. Payload capture only turns on if you explicitly set `LANGSMITH_HIDE_INPUTS=false` / `LANGSMITH_HIDE_OUTPUTS=false` (not recommended: chats can include minors and sensitive content). The key and trace payloads are never logged by app code.
