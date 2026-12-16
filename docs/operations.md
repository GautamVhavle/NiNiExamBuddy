# Setup, deploy and operate

Everything needed to run NiNiExamBuddy locally, ship it to Vercel and keep the API safe. It is also the deep-dive linked from the README.

## Prerequisites

- Node.js `^20.19.0 || >=22.12.0` (what Vite 8 supports; this repo was developed on Node 24).
- npm.
- [Vercel CLI](https://vercel.com/docs/cli) for full-stack local dev (`npm i -g vercel`, or prefix commands with `npx vercel`).

## Install and configure

```bash
npm install
cp .env.example .env.local
# open .env.local and fill in OPENCODE_API_KEY
```

`.env.local` is gitignored. Never commit it or paste the key anywhere else. Only `OPENCODE_API_KEY` needs a real local value; the other variables in `.env.example` already have safe defaults.

## Run locally

```bash
# full stack: Vite frontend + /api Vercel Functions on http://localhost:3000
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000

# frontend only: /api routes will not exist, so chat, quiz and studio calls fail
npm run dev
```

> **Heads-up:** Vercel CLI 53.x does **not** read `.env.local` itself. Export the variables before `vercel dev` as shown above, or copy `.env.local` to `.env` (also gitignored). Use `vercel dev` for any API work and for the prompt smoke checks.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (frontend only) |
| `vercel dev --yes --listen 3000` | Vite dev server plus `/api/*` Vercel Function locally (export env vars first) |
| `npm run typecheck` | `tsc -b` across the app, node and api tsconfigs |
| `npm run lint` | oxlint |
| `npm run build` | typecheck plus production build to `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run check:readme` | validate README links, images, anchors, cast, stack and copy rules |
| `npm run sync:readme` | regenerate the README AUTO blocks (cast table and stack table) |
| `npx tsx scripts/smoke-chat.ts` | manual prompt smoke check against `http://localhost:3000/api/chat` |
| `npx tsx scripts/smoke-chat.ts --matrix` | 6 built-in personas x 3 representative cases plus a heuristic rubric summary |
| `npx tsx scripts/smoke-studio.ts` | manual Studio smoke check (`--kind game|sheet|visual`, `--prompt`, `--out`) |
| `node scripts/build-nini-icons.mjs` | regenerate NiNi icons (`public/favicon.svg`, PNG icons) from the 36x36 grid |

## Prompt smoke checks

`scripts/smoke-chat.ts` is a manual, print-only prompt check (not a test suite). It needs `vercel dev` running on port 3000 with `.env.local` loaded:

```bash
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000
# in another terminal:
npx tsx scripts/smoke-chat.ts            # the 8 cases from docs/ai-engineering §12
npx tsx scripts/smoke-chat.ts --matrix   # 6 built-in personas x 3 cases: concept ladder, safety, re-explain
```

The matrix prints each reply plus a compact heuristic rubric summary (ladder sections, check question, math format, Hinglish, persona voice hints, safety flags). Bump `PROMPT_VERSION` in `shared/prompt-version.ts` whenever prompt text changes, and re-run the smoke check.

`scripts/smoke-studio.ts` checks the streamed HTML artifact pipeline the same way:

```bash
npx tsx scripts/smoke-studio.ts                       # default prompt set
npx tsx scripts/smoke-studio.ts --kind game           # defaults for one kind
npx tsx scripts/smoke-studio.ts --kind visual --prompt "Gravity ka poster banao"
npx tsx scripts/smoke-studio.ts --out /tmp/studio-out # also save each generated HTML
```

## Environment variables

Set these in `.env.local` for local `vercel dev` and in Vercel project settings for deployments. Never use a `VITE_*` prefix for anything secret: Vite inlines those into the browser bundle.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENCODE_API_KEY` | Yes (server) | none | Provider key for OpenCode Go. Read lazily in `server/env.ts`; never logged or sent to the client. |
| `OPENCODE_BASE_URL` | No | `https://opencode.ai/inference/go/openai/v1` | OpenAI-compatible base URL (OpenCode Go). Change it to swap providers. |
| `APP_VERSION` | No | `0.1.0` | Version returned by `/api/health` and shown in Settings › About. |
| `LANGSMITH_TRACING` | No | `false` | Set to `true` (with an API key) to enable LangSmith tracing. Any of `LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING` or `LANGCHAIN_TRACING_V2` being truthy enables it. |
| `LANGSMITH_API_KEY` | No | none | LangSmith API key. |
| `LANGSMITH_PROJECT` | No | `niniexambuddy` | LangSmith project name. |
| `LANGSMITH_ENDPOINT` | No | LangSmith default | Passed through untouched for workspaces in another region. |
| `LANGSMITH_HIDE_INPUTS` / `LANGSMITH_HIDE_OUTPUTS` | No | `true` | Hide message content from traces; only a literal `false` turns capture on (not recommended, since chats can include minors and sensitive content). |

Legacy `LANGCHAIN_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_API_KEY`, `LANGCHAIN_PROJECT`, `LANGCHAIN_HIDE_INPUTS` and `LANGCHAIN_HIDE_OUTPUTS` aliases are honoured too. Any of the four tracing flags works with either `LANGSMITH_API_KEY` or `LANGCHAIN_API_KEY`. Tracing details are below.

## Deployment

- The Vercel project is **`niniexambuddy`** (<https://niniexambuddy.vercel.app>), connected to GitHub repo `GautamVhavle/NiNiExamBuddy`. Pushes to `main` auto-deploy through the Vercel Git integration; `vercel --prod` deploys manually.
- Add the provider key yourself for **both** production and preview environments (agents never handle the raw key):

  ```bash
  vercel env add OPENCODE_API_KEY production
  vercel env add OPENCODE_API_KEY preview
  ```

  `vercel env ls` lists variable names and their environments, not values. Add optional variables (`OPENCODE_BASE_URL`, `LANGSMITH_*`, `APP_VERSION`) the same way.
- **Vercel Web Analytics:** enabled on the project (project feature `webAnalytics` and `POST /web/insights/toggle` with `value: true`), with `<Analytics />` rendered by `src/App.tsx` in production builds through `@vercel/analytics`. Its same-origin `/_vercel/insights/*` script and beacons fit the existing CSP (`script-src 'self'` and `connect-src 'self'`); it collects cookieless page views, not chat content. After toggling it on, redeploy so the `/_vercel/insights/*` routes exist.
- Health check (needs no provider key):

  ```bash
  curl -s https://niniexambuddy.vercel.app/api/health
  # {"ok":true,"version":"0.1.0"}
  ```

- Edge abuse protection (a Vercel Firewall rate-limit rule for `/api/*`) is a dashboard or CLI step documented below.

## Abuse protection

The API is one stateless function (`api/index.ts`) that wraps the boundary with `readJsonBody` (a 3.8 MB request-body cap, under Vercel's 4.5 MB limit) and zod validation before any model call. Both paid model routes (`POST /api/chat`, `POST /api/quiz`, plus `/api/studio/*`) also require `Content-Type: application/json` (415 otherwise) and reject cross-origin browser requests (`Origin` must match the request host and `Sec-Fetch-Site` must be `same-origin` or `none`; 403 otherwise), so a third-party page cannot spend provider quota with a simple `text/plain` POST. Non-browser callers that send no `Origin` or `Sec-Fetch-Site` (curl, scripts) are still allowed. There is no server database, no auth and no in-memory rate-limit store, so edge abuse protection lives in Vercel's firewall. **Apply this yourself** (agents never touch your Vercel account).

### Rate-limit `/api/*` in Vercel Firewall (recommended: 30 req/min per IP)

Dashboard steps:

1. Open the [Vercel dashboard](https://vercel.com/dashboard), project **niniexambuddy**, **Firewall**, **Configure**, **+ New Rule**.
2. Name: `Rate limit /api/*`.
3. **If**: **Request Path**, **Starts with**, `/api/`.
4. **Then**: **Rate Limit**, strategy **Fixed Window**, **Time Window** `60` seconds, **Request Limit** `30`, counting key `IP`, exceeded action **Too Many Requests (429)** (or **Log** first while you watch real traffic).
5. **Save Rule**, **Review Changes**, **Publish** (takes effect immediately, no redeploy needed).

CLI equivalent (run `vercel login` and link the project first; `rules add` stages a draft and `publish` makes it live):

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

### Vercel BotID: not enabled (documented, skipped)

Vercel BotID is an invisible CAPTCHA for high-value endpoints. Current docs (checked 2026-12) do support non-Next.js projects: install the `botid` package, call `initBotId({ protect: [{ path: '/api/chat', method: 'POST' }, { path: '/api/quiz', method: 'POST' }] })` from `botid/client/core` during app initialization, and call `checkBotId()` from `botid/server` in the Node function before handling the request (Basic validation is free on all plans; Deep Analysis is Pro, $1 per 1,000 calls).

It is **not wired in this repo** because:

- It requires adding the `botid` npm dependency (and the client challenge script), and the launch scope froze `package.json`.
- It only works end-to-end on Vercel deployments, blocks plain `curl` and script traffic to protected routes in production by design, and returns `isBot: false` in local development, so the smoke script would need bypass handling for production testing.
- The rate-limit rule above (plus WAF managed bot rules in the dashboard) already covers the cheap abuse cases for this app's single stateless function.

To enable it later: `npm i botid`, add `initBotId` in the app entry for both `/api/chat` and `/api/quiz` POST requests, and call `checkBotId()` in `server/routes/chat.ts` and `server/routes/quiz.ts`, returning a 403 `ApiErrorBody` when `isBot` is true. Reference: <https://vercel.com/docs/botid/get-started>.

## Security headers and CSP

Security headers and `Content-Security-Policy` are configured in `vercel.json`. The base headers apply to every route (`source: "/(.*)"`):

| Header | Value |
| --- | --- |
| `X-Content-Type-Options` | `nosniff` |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self), microphone=()` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

The app document and assets also receive a strict CSP (`default-src 'self'` with hashed inline scripts, `script-src-attr 'none'`, `img-src 'self' data: blob:`, `connect-src 'self'`, `frame-ancestors 'none'`, and `'wasm-unsafe-eval'` for PDF.js decoders). The sandboxed frames `/artifact-frame.html` and `/game-frame.html` each get their own locked-down CSP (`default-src 'none'`, inline styles and scripts only, no network). Read the live values from [`vercel.json`](../vercel.json) instead of copying hashes into docs.

Why each piece is needed:

- `script-src` hashes (no `'unsafe-inline'` for scripts): the first hash allows only the inline pre-paint theme script in `index.html`; the second hash is the fixed `@vitejs/plugin-react` refresh preamble that `vercel dev` injects locally, so HMR keeps working (it is not present in production HTML). If you edit the inline theme script in `index.html` or upgrade `@vitejs/plugin-react`, recompute the hash:

  ```bash
  node -e "const h=require('fs').readFileSync('index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];console.log('sha256-'+require('crypto').createHash('sha256').update(h).digest('base64'))"
  ```

  and paste it into `vercel.json`.
- `'wasm-unsafe-eval'`: PDF.js image decoders (JPEG 2000 / JBIG2, bundled by `unpdf`) compile WebAssembly. Without it PDF text extraction still works through slower JS fallbacks. It does **not** allow `eval()`.
- `script-src-attr 'none'`: blocks inline event-handler attributes (`onclick=...`); React attaches handlers through the DOM, so the app needs none.
- `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin` harden isolation; all app assets and requests are same-origin.
- `style-src 'unsafe-inline'`: KaTeX, mermaid and React inline `style` attributes.
- `img-src data: blob:`: attachment thumbnails, character avatars and image previews are data and blob URLs; `media-src blob:` covers audio and video object URLs.
- `worker-src 'self' blob:`: `browser-image-compression` and `canvas-confetti` spawn blob workers; `unpdf` and PDF.js run their fake worker in-thread; Shiki uses its JavaScript regex engine (no wasm).
- `connect-src 'self'`: the SPA only talks to its own `/api/*`.

Notes:

- `vercel dev` applies these headers to `/api/*` and document responses (check with `curl -sI http://localhost:3000/api/health`) and serves the app through Vite's dev server. Verify the production build on a preview deployment for the clean, preamble-free console.
- Vercel's preview deployment toolbar (`vercel.live`) is not allowed by this policy. On preview URLs the toolbar is blocked, which is expected. Production has no toolbar.

## Optional LangSmith tracing

Tracing is **off by default**: no env change, no network calls and no behaviour change when unset. To enable it (for debugging only):

```bash
# .env.local (local) or Vercel env vars (production). Never commit the key.
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=ls__...
LANGSMITH_PROJECT=niniexambuddy   # optional, this is the default
```

`server/tracing.ts` checks lazily before the first model call whether any of the four tracing flags (`LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_TRACING_V2`) is truthy (`true` or `1`) together with a non-empty API key (`LANGSMITH_API_KEY`, or legacy `LANGCHAIN_API_KEY`). When enabled it wires the env vars LangChain JS / LangSmith read (plus the legacy aliases; `LANGSMITH_PROJECT` falls back to `LANGCHAIN_PROJECT`, then `niniexambuddy`). Every model run is tagged with `purpose`, `tier`, `personaId` and `PROMPT_VERSION` through `sessionCallOptions` in `server/ai/model.ts`. `LANGSMITH_ENDPOINT` is passed through untouched if your workspace is in another region.

Privacy: whenever any tracing flag is active, `server/tracing.ts` forces `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` (also wired to the legacy `LANGCHAIN_HIDE_INPUTS` and `LANGCHAIN_HIDE_OUTPUTS` aliases), so message text and image data URLs never leave the function. Runs, timings, token usage and tags are still recorded. Payload capture only turns on if you explicitly set `LANGSMITH_HIDE_INPUTS=false` or `LANGSMITH_HIDE_OUTPUTS=false` (or the matching legacy alias), which is not recommended: chats can include minors and sensitive content. The key and trace payloads are never logged by app code.
