# Setup, deploy and operate

Everything needed to run NiNiExamBuddy locally, ship the frontend to Vercel, run the backend on Vercel Functions or Google Cloud Run, and keep the API safe. It is also the deep-dive linked from the README.

## Prerequisites

- Node.js `^20.19.0 || >=22.12.0` (what Vite 8 supports; this repo was developed on Node 24).
- npm.
- [Vercel CLI](https://vercel.com/docs/cli) for full-stack local dev (`npm i -g vercel`, or prefix commands with `npx vercel`).
- [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) when deploying the API to Cloud Run (`brew install --cask google-cloud-sdk` on macOS).

## Install and configure

```bash
npm install
cp .env.example .env.local
# open .env.local and fill in OPENCODE_API_KEY, ELEVENLABS_API_KEY and VITE_AUTH0_CLIENT_ID
```

`.env.local` is gitignored. Never commit it or paste the key anywhere else. `OPENCODE_API_KEY`, `ELEVENLABS_API_KEY` and `VITE_AUTH0_CLIENT_ID` need real local values (the Auth0 client id is a public SPA identifier, not a secret); the other variables in `.env.example` already have safe defaults for the `lightningzzz.us.auth0.com` tenant and the `https://niniexambuddy.vercel.app/api` audience. `ELEVENLABS_API_KEY` powers character voices; without it chat still works and voice buttons show a calm Hinglish setup message. On the ElevenLabs Free plan only the premade voices mapped in `shared/voices.ts` are available via the API; upgrading lets you swap in Voice Library Hinglish voices by editing that one file (keep the bundled samples in sync).

## Run locally

```bash
# full stack: Vite frontend + /api Vercel Functions on http://localhost:3000
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000

# alternative: Node API server on http://localhost:8080 (same app as Cloud Run)
npm run server
# then point the Vite dev server at it (separate terminal):
VITE_API_BASE_URL=http://localhost:8080 npm run dev

# frontend only: /api routes will not exist, so chat, quiz and studio calls fail
npm run dev
```

> **Heads-up:** Vercel CLI 53.x does **not** read `.env.local` itself. Export the variables before `vercel dev` as shown above, or copy `.env.local` to `.env` (also gitignored). Use `vercel dev` for any API work and for the prompt smoke checks. The Node server loads `.env.local` with Node's `--env-file-if-exists` flag and listens on `PORT` (default `8080`); localhost origins are allowed automatically when `NODE_ENV` is not `production`.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (frontend only) |
| `npm run server` | Node API server (`server/run.ts`) on port 8080, same Hono app as Cloud Run |
| `vercel dev --yes --listen 3000` | Vite dev server plus `/api/*` Vercel Function locally (export env vars first) |
| `npm run typecheck` | `tsc -b` across the app, node, api and e2e tsconfigs |
| `npm run lint` | oxlint |
| `npm test` | Node test runner (via tsx): boundary, rate-limit, upstream, URL/avatar, tracing/auth unit tests |
| `npm run test:e2e` | Playwright browser E2E against the Vite dev server with deterministic Auth0/API mocks |
| `npm run build` | typecheck plus production build to `dist/` |
| `npm run preview` | serve the production build locally |
| `npm run check:readme` | validate README links, images, anchors, cast, stack and copy rules |
| `npm run sync:readme` | regenerate the README AUTO blocks (cast table and stack table) |
| `SMOKE_AUTH_TOKEN=… npx tsx scripts/smoke-chat.ts` | manual prompt smoke check against `http://localhost:3000/api/chat` (needs a bearer token) |
| `SMOKE_AUTH_TOKEN=… npx tsx scripts/smoke-chat.ts --matrix` | 6 built-in personas x 3 representative cases plus a heuristic rubric summary |
| `npx tsx scripts/smoke-studio.ts` | manual Studio smoke check (`--kind game|sheet|visual`, `--prompt`, `--out`) |
| `node scripts/build-nini-icons.mjs` | regenerate NiNi icons (`public/favicon.svg`, PNG icons) from the 36x36 grid |

## Prompt smoke checks

`scripts/smoke-chat.ts` is a manual, print-only prompt check (not a test suite). It needs `vercel dev` running on port 3000 with `.env.local` loaded, and every request needs a signed-in bearer token (`SMOKE_AUTH_TOKEN`, see [Authentication](#authentication-auth0)):

```bash
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000
# in another terminal:
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-chat.ts            # the 8 cases from docs/ai-engineering §12
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-chat.ts --matrix   # 6 built-in personas x 3 cases: concept ladder, safety, re-explain
```

The matrix prints each reply plus a compact heuristic rubric summary (ladder sections, check question, math format, Hinglish, persona voice hints, safety flags). Bump `PROMPT_VERSION` in `shared/prompt-version.ts` whenever prompt text changes, and re-run the smoke check.

`scripts/smoke-studio.ts` checks the streamed HTML artifact pipeline the same way (also needs `SMOKE_AUTH_TOKEN`):

```bash
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-studio.ts                       # default prompt set
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-studio.ts --kind game           # defaults for one kind
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-studio.ts --kind visual --prompt "Gravity ka poster banao"
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-studio.ts --out /tmp/studio-out # also save each generated HTML
```

## SEO, Search Console and AI discovery

The public landing page is the only indexable route. `index.html` owns the title, meta description, canonical, Open Graph/Twitter tags, JSON-LD graph and the Google Search Console verification meta tag; `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`, `public/llms-full.txt` and `public/index.md` cover crawlers and AI agents; `vercel.json` adds the markdown/LLM `Link` header on `/` and `X-Robots-Tag: noindex, nofollow` on `/login`, `/callback` and `/welcome`. Keep these files in sync and run `npm test` (which includes `shared/__tests__/seo.test.ts`). Full runbook, Search Console steps, DNS caveat for `vercel.app`, audit snapshot and marketing recommendations live in [`docs/seo.md`](seo.md).

## Browser E2E (Playwright)

`npm run test:e2e` runs Playwright Test (`e2e/auth-onboarding.spec.ts`) against a Vite dev server on `http://127.0.0.1:4179` started by `playwright.config.ts`. The config passes fake public `VITE_AUTH0_*` values to the dev server; no real Auth0 credentials, provider keys or network calls are used. Install Chromium once locally with `npx playwright install chromium` (CI uses `npx playwright install --with-deps chromium`).

`e2e/support/auth0-mocks.ts` intercepts the hosted Auth0 and API boundary at the browser network level:

- `GET https://lightningzzz.us.auth0.com/authorize` records the query (including `state`, `nonce`, `redirect_uri`, `connection`, `screen_hint`, `login_hint`) and answers `302` to the app's `/callback?code=e2e-code&state=…`.
- `OPTIONS`/`POST https://lightningzzz.us.auth0.com/oauth/token` answers CORS preflight and the authorization-code/refresh grant with an RS256-shaped ID token carrying the matching `iss`, `aud` and authorization-code `nonce`.
- `POST /api/chat` returns a valid AI SDK UI message SSE stream so the welcome thread renders its reply without a provider.

The spec proves guest protection and requested-path preservation (`/characters` → `/login`), the updated email helper and absence of in-app signup UI, the Auth0 hosted-page handoff (`screen_hint: 'login'`), all nine onboarding steps ending in the fresh `/c/<threadId>` chat, the IndexedDB `soul/me` row plus `nini:settings` `onboarding: 'done'` flag, onboarded access to `/characters`, and navigation freshness when the soul row is deleted while the localStorage flag stays stale (`/library` → `/welcome`, stale flag reset to `pending`). This is deterministic browser coverage of the app's own flow; it does not replace a real tenant login check. Playwright artifacts (`test-results/`, `playwright-report/`, `blob-report/`) are gitignored.

## Environment variables

Set these in `.env.local` for local dev, in Vercel project settings for Vercel deployments, and in Cloud Run environment variables or Secret Manager for the Cloud Run backend. Never use a `VITE_*` prefix for anything secret: Vite inlines those into the browser bundle.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENCODE_API_KEY` | Yes (server) | none | Provider key for OpenCode Go. Read lazily in `server/env.ts`; never logged or sent to the client. |
| `OPENCODE_BASE_URL` | No | `https://opencode.ai/inference/go/openai/v1` | OpenAI-compatible base URL (OpenCode Go). Change it to swap providers. |
| `ELEVENLABS_API_KEY` | Yes for voices (server) | none | ElevenLabs key for `POST /api/voice` (character reply playback and previews). Read lazily in `server/env.ts`; never logged or sent to the client. The Free plan uses the premade voices in `shared/voices.ts`; library voices need a paid plan. |
| `APP_VERSION` | No | `0.1.0` | Version returned by `/api/health` and shown in Settings › About. |
| `LANGSMITH_TRACING` | No | `false` | Set to `true` (with an API key) to enable LangSmith tracing. Any of `LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING` or `LANGCHAIN_TRACING_V2` being truthy enables it. |
| `LANGSMITH_API_KEY` | No | none | LangSmith API key. |
| `LANGSMITH_PROJECT` | No | `niniexambuddy` | LangSmith project name. |
| `LANGSMITH_ENDPOINT` | No | LangSmith default | Passed through untouched for workspaces in another region. |
| `LANGSMITH_HIDE_INPUTS` / `LANGSMITH_HIDE_OUTPUTS` | No | `true` | Hide message content from traces; only a literal `false` turns capture on (not recommended, since chats can include minors and sensitive content). |
| `VITE_AUTH0_DOMAIN` | Yes (client) | none | Auth0 tenant domain used by the SPA SDK (`lightningzzz.us.auth0.com`). Public, baked into the bundle. |
| `VITE_AUTH0_CLIENT_ID` | Yes (client) | none | Client id of the `NiNiExamBuddy Web` SPA application. Public identifier, not a secret. |
| `VITE_AUTH0_AUDIENCE` | Yes (client) | none | API audience requested for access tokens (`https://niniexambuddy.vercel.app/api`). |
| `AUTH0_DOMAIN` | Yes (server) | none | Tenant domain used by `server/auth.ts` for the issuer and JWKS URL. Never sent to the browser. |
| `AUTH0_AUDIENCE` | Yes (server) | none | Expected `aud` claim in access tokens. |
| `CORS_ORIGINS` | No (recommended for Cloud Run) | empty (same-origin only; localhost allowed outside production) | Comma-separated browser origins allowed to call the API cross-origin. Production Vercel frontend: `https://niniexambuddy.vercel.app`. |
| `VITE_API_BASE_URL` | No (client) | empty (same-origin `/api/*`) | Cloud Run service origin, for example `https://nini-api-xxxxx.a.run.app`, with no trailing slash. Public, baked into the bundle; empty keeps `/api/*` relative for Vercel or local dev. |
| `SMOKE_AUTH_TOKEN` | Scripts only | none | Bearer token for `scripts/smoke-chat.ts`. Keep it in the shell only; never add it to `.env.local`, Vercel or git. |

Legacy `LANGCHAIN_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_API_KEY`, `LANGCHAIN_PROJECT`, `LANGCHAIN_HIDE_INPUTS` and `LANGCHAIN_HIDE_OUTPUTS` aliases are honoured too. Any of the four tracing flags works with either `LANGSMITH_API_KEY` or `LANGCHAIN_API_KEY`. Tracing details are below.

## Authentication (Auth0)

Every app route (`/chat`, `/c/:id`, `/welcome`, `/library`, `/characters`, `/chats`, `/f/:id`, `/progress`, `/games`, `/cheatsheets`, `/visualisations`, `/settings`, `/quiz`, `/studio/:kind/:id`) and every model API route requires a signed-in Auth0 session. `/`, `/login`, `/callback` and `/api/health` are public. The landing page stays outside the Auth0 SDK chunk.

Onboarding is mandatory for every app route except `/welcome` itself: `RequireAuth` redirects guests to `/login` with the attempted path kept in router state, and `RequireOnboarding` verifies the actual saved soul row in IndexedDB before `ShellLayout`, `/quiz`, `/studio/:kind/:id` or the shell wildcard renders. Verification is keyed to the current navigation (`location.key`), so every route change fails closed to the route loading scene until that destination's soul check resolves; once the shell has been allowed, a navigation re-check keeps it mounted but `hidden`/`inert` behind the loading scene instead of unmounting it (preserving the shared `ChatView` across `/chat` → `/c/:threadId`). A signed-in learner without a soul goes to `/welcome` (the landing CTAs only use the settings flag as a hint); completing onboarding creates the welcome thread and always replaces the route with that first chat (`/c/:threadId`), never the originally clicked page. Only a verified onboarded learner reaches the requested destination.

### Tenant resources

Tenant: `lightningzzz.us.auth0.com` (the CSP in `vercel.json` allowlists this origin; update it if the tenant changes).

| Resource | Name | Key settings |
| --- | --- | --- |
| SPA application | `NiNiExamBuddy Web` | `app_type: spa`, grant types `authorization_code` + `refresh_token`, refresh token rotation on (rotating, expiring), first party, OIDC conformant |
| Callback URLs | | `http://localhost:3000/callback`, `http://localhost:5402/callback`, `https://niniexambuddy.vercel.app/callback` |
| Allowed logout URLs | | `http://localhost:3000/login`, `http://localhost:5402/login`, `https://niniexambuddy.vercel.app/login` |
| Allowed origins (`allowed_origins` + `web_origins`) | | `http://localhost:3000`, `http://localhost:5402`, `https://niniexambuddy.vercel.app` |
| API resource server | `NiNiExamBuddy API` | identifier/audience `https://niniexambuddy.vercel.app/api`, `RS256`, `allow_offline_access: true`, first-party consent skipped, SPA authorized through a client grant |
| Database connection | `Username-Password-Authentication` | enabled for the SPA (email + password) |
| Social connection | `google-oauth2` | enabled for the SPA (Sign in with Google) |
| Post Login Action | `NiNi user claims` | deployed and bound to `post-login` v3; adds namespaced `email` and `name` claims to the access and ID token |
| Branding | Universal Login | accent, background and HTTPS logo (`https://niniexambuddy.vercel.app/assets/icon-512.png`) |

The Action code (namespace `https://niniexambuddy.vercel.app/`):

```js
exports.onExecutePostLogin = async (event, api) => {
  const ns = 'https://niniexambuddy.vercel.app/'
  const email = event.user.email || ''
  const name = event.user.name || event.user.nickname || ''
  if (email) {
    api.accessToken.setCustomClaim(`${ns}email`, email)
    api.idToken.setCustomClaim(`${ns}email`, email)
  }
  if (name) {
    api.accessToken.setCustomClaim(`${ns}name`, name)
    api.idToken.setCustomClaim(`${ns}name`, name)
  }
}
```

If the Google button answers with an Auth0 error, confirm the `google-oauth2` connection has valid Google OAuth credentials in the Auth0 Dashboard (Authentication › Social). A custom domain is only needed for further Universal Login customisation (ACUL), not for the default branded page.

### Hosted signup policy

- `/login` never renders a separate signup screen, button or link, and app code never sends `screen_hint: 'signup'`. New-account creation and password entry both stay on Auth0's hosted Universal Login page (the tenant currently shows its standard `Don't have an account? Sign up` link there).
- Keep signup enabled on the Auth0 tenant so new learners can create an account from the hosted page; any change to that policy (for example disabling public signup or restricting database signups) is an Auth0 Dashboard / Management API change outside this repo, not an app-code change. A repo deploy must not silently break new-account creation.
- The email helper under `/login` tells learners that both password entry and creating a new account happen on Auth0's secure page (`copy.auth.login.passwordNote`), and structural tests guard against reintroducing in-app signup UI or `screen_hint: 'signup'`.

### How the login flow works

1. Landing CTAs (Characters Studio, Chat, Library, Settings, etc.) go straight to `/login` with the attempted app path in router state, and any direct protected-route hit by a guest is sent there too. `/login` is a branded Rough Copy page (docs/design-system.md §7) with Google and email login only (no separate signup action; new accounts are created on Auth0's hosted page): **Google se aage badho** calls `loginWithRedirect({ connection: 'google-oauth2' })`; the email form calls `loginWithRedirect({ connection: 'Username-Password-Authentication', screen_hint: 'login', login_hint })`. Password entry, new-account creation and Google consent always happen on Auth0's hosted Universal Login page, never in app code.
2. Auth0 redirects to `/callback`. The SDK (`@auth0/auth0-react`, loaded lazily inside `AuthLayout`) exchanges the code with PKCE, caches tokens in `localStorage`, and `onRedirectCallback` navigates to the sanitized `returnTo` path (same-origin absolute paths only).
3. `RequireAuth` guards `/welcome` and every app route (shell, `/quiz`, `/studio/:kind/:id`). It waits for the SDK, syncs the per-account local data scope (see below) and renders the app. Inside it, `RequireOnboarding` re-verifies the soul for every navigation (`location.key`; chat, characters/studio, library, settings, quiz, standalone studio viewer, wildcard): checking fails closed to the loading scene, not-done goes to `/welcome`, and signed-in `/login` visitors without onboarding are also sent to `/welcome` instead of their `returnTo`. A `done` result from the previous route never unlocks the next route until its fresh soul check resolves; focus/visibility and settings-flag changes re-verify too. Onboarding completion always opens the first chat `/c/:threadId`.
4. Every API call carries `Authorization: Bearer <access token>` (`authFetch` in `src/features/auth/token.ts`; also wired into the chat transport, quiz and studio helpers). A 401 on a request that carried a token triggers one silent re-login (throttled to one per 10 s) keeping the current path.
5. The server verifies every token in `server/auth.ts` with `jose`: remote JWKS (cached per tenant domain), `RS256`, issuer `https://<domain>/` and audience `AUTH0_AUDIENCE`; oversized bearer strings (>4096 chars) are rejected before JWT work. Missing, invalid or expired tokens answer `401` with `{ error: { code: "UNAUTHORIZED", message } }`. The verified user (`sub`, namespaced `email` and `name`) is threaded into every model call; LangSmith metadata only receives a one-way hashed account id (`userIdHash`), never raw sub, email or name.
6. **Log out** in the sidebar profile menu clears the active local scope markers and calls Auth0 `/v2/logout`, returning to `/login`.

### Per-account local data

The app stays local-first: no server database. To keep two accounts on one browser apart without migrating existing users:

- `nini:db-owner` stores the Auth0 `sub` of the first account that signs in on this browser. That account keeps the legacy `nini` IndexedDB database and all unscoped `localStorage` keys, so existing local data is preserved.
- Any other account gets its own IndexedDB database `nini-u-<hash>` and a `u:<hash>:` prefix on every scoped `localStorage` key (`nini:settings`, `nini:sidebar`, quiz drafts, progress snapshots, dismissed intro card, notification ask, starter-folder flag). The hash is a stable FNV-1a 32-bit hash of the Auth0 `sub` (`src/lib/user-scope.ts`).
- `nini:active-scope` and `nini:active-db` hold the active account's markers. `RequireAuth` compares them with the signed-in user and reloads the page once when they differ, because Dexie reads the database name at module load. The inline theme script in `index.html` reads the same prefix, so the theme stays flash-free.
- Logging out clears only the active markers; per-account data stays for the next sign-in. Blocked `localStorage` falls back to the legacy scope.

### Getting a token for scripts

`scripts/smoke-chat.ts` needs a bearer token. With the Auth0 CLI logged in to the tenant:

```bash
auth0 test token --audience https://niniexambuddy.vercel.app/api
# copy the printed access token, then:
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-chat.ts
```

Tokens expire; an expired or wrong-audience token prints `[HTTP 401]`.

## Deployment

### Cloud Run backend (Google Cloud)

The backend can run as a stateless Cloud Run service while the frontend stays on Vercel. `server/run.ts` serves the same Hono app as `api/index.ts` through `@hono/node-server`; `Dockerfile` builds a Node 24 image. The browser calls the Cloud Run origin directly through `VITE_API_BASE_URL`, so no Vercel Function is required in this mode.

- Project: **`nini-exam-buddy`**. Suggested region: **`asia-south1`** (Mumbai). Suggested service: **`nini-api`**.
- Billing must be enabled on the project (an **open** Cloud Billing account linked to the project). Cloud Run, Cloud Build, Artifact Registry, Secret Manager and Billing Budgets APIs must be enabled.
- Keep Auth0 unchanged: the API audience remains the identifier `https://niniexambuddy.vercel.app/api` (it is not the endpoint URL), so existing tokens and callback URLs keep working.
- Store `OPENCODE_API_KEY`, `ELEVENLABS_API_KEY` and `LANGSMITH_API_KEY` in Secret Manager (or as Cloud Run env vars if you accept them being visible in service config); set `OPENCODE_BASE_URL`, `LANGSMITH_*`, `AUTH0_DOMAIN`, `AUTH0_AUDIENCE`, `APP_VERSION` and `CORS_ORIGINS=https://niniexambuddy.vercel.app` as env vars. Never put secrets in `VITE_*`.

Build and deploy from the repo root:

```bash
gcloud config set project nini-exam-buddy
gcloud run deploy nini-api \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080 \
  --min-instances 0 \
  --max-instances 3 \
  --cpu 1 \
  --memory 512Mi \
  --concurrency 40 \
  --timeout 300 \
  --set-env-vars NODE_ENV=production,CORS_ORIGINS=https://niniexambuddy.vercel.app,...
```

- Cloud Run requests are public at the IAM layer because the browser sends an Auth0 bearer token, not a Google identity token. The app still enforces `Authorization` on every model route. Keep `--allow-unauthenticated` only for the service origin and add edge rate limiting or Cloud Armor if abuse appears.
- `--max-instances 3`, `--min-instances 0`, `--cpu 1`, `--memory 512Mi` and `--concurrency 40` keep small traffic inside the Cloud Run free tier (2M requests, 180k vCPU-seconds and 360k GiB-seconds per month on request-based billing) and cap runaway spend. The service scales to zero when idle.
- Cloud Run supports **spend cap budgets** (monthly, scoped to one project and `run.googleapis.com`): set one in Cloud Billing for project `nini-exam-buddy` at your cap (for example ₹100 or $1, matching the billing account currency). Spend caps pause Cloud Run usage after gross estimated spend exceeds 100%, but enforcement is not instant and in-flight requests finish. Add an alerts-only budget for the whole project as well if you want warnings for Cloud Build or Artifact Registry usage.
- After the first deploy, copy the `https://nini-api-...a.run.app` origin into Vercel's `VITE_API_BASE_URL` production env, add it to `connect-src` in `vercel.json`, redeploy the frontend, and verify `/api/health`, chat streaming, quiz and studio SSE. Remove the Vercel Function only after the Cloud Run path is verified.

### Vercel

- The Vercel project is **`niniexambuddy`** (<https://niniexambuddy.vercel.app>), connected to GitHub repo `GautamVhavle/NiNiExamBuddy`. Pushes to `main` auto-deploy through the Vercel Git integration; `vercel --prod` deploys manually.
- Add the provider key yourself for **both** production and preview environments (agents never handle the raw key):

  ```bash
  vercel env add OPENCODE_API_KEY production
  vercel env add OPENCODE_API_KEY preview
  vercel env add ELEVENLABS_API_KEY production
  vercel env add ELEVENLABS_API_KEY preview
  ```

  `vercel env ls` lists variable names and their environments, not values. Add optional variables (`OPENCODE_BASE_URL`, `LANGSMITH_*`, `APP_VERSION`) the same way. Character voices fail with a calm Hinglish toast when `ELEVENLABS_API_KEY` is missing; chat, quiz and studio keep working.
- Auth0 envs (public SPA identifiers plus server verification) must exist for **both** production and preview or login fails closed:

  ```bash
  for name in VITE_AUTH0_DOMAIN VITE_AUTH0_CLIENT_ID VITE_AUTH0_AUDIENCE AUTH0_DOMAIN AUTH0_AUDIENCE; do
    vercel env add "$name" production
    vercel env add "$name" preview
  done
  ```

  `VITE_AUTH0_*` values are public identifiers; `AUTH0_DOMAIN` and `AUTH0_AUDIENCE` stay server-side. Redeploy after adding or changing them because Vite bakes `VITE_*` values into the build.
- **Vercel Web Analytics:** enabled on the project (project feature `webAnalytics` and `POST /web/insights/toggle` with `value: true`), with `<Analytics />` rendered by `src/App.tsx` in production builds through `@vercel/analytics`. Its same-origin `/_vercel/insights/*` script and beacons fit the existing CSP (`script-src 'self'` and `connect-src 'self'`); it collects cookieless page views, not chat content. After toggling it on, redeploy so the `/_vercel/insights/*` routes exist.
- Health check (needs no provider key):

  ```bash
  curl -s https://niniexambuddy.vercel.app/api/health
  # {"ok":true,"version":"0.1.0"}
  ```

- Edge abuse protection (a Vercel Firewall rate-limit rule for `/api/*`) is a dashboard or CLI step documented below.

## Abuse protection

The API is one stateless Hono app (`api/index.ts` on Vercel, `server/run.ts` on Cloud Run). Every protected model/audio route uses `parseProtectedJson` (`server/http/route-kit.ts`) in a fixed order: `guardModelRequest` (JSON content type, no compressed request bodies, same-origin/`CORS_ORIGINS` browser allowlist) → Auth0 bearer verification → per-user fixed-window rate limit → bounded `readJsonBody` (3.8 MB chat/quiz/studio, 16 KB voice) → zod validation. Non-browser callers with no `Origin`/`Sec-Fetch-Site` (curl, smoke scripts) still work with a valid bearer token. Per-user limits are 24/min chat, 10/min quiz, 12/min studio and flashcards, 30/min voice; allowed responses carry `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset`, and 429s add `Retry-After` with `RATE_LIMITED`. API responses are `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, with `Vary: Origin`; errors share the same headers. There is no server database; the rate-limit counter map is ephemeral and bounded (5,000 keys) per instance, so it is defense-in-depth, **not** a global quota across serverless instances. Keep the edge firewall rule below as the hard outer guard. **Apply this yourself** (agents never touch your cloud accounts).

### Rate-limit `/api/*` in Vercel Firewall (recommended: 30 req/min per IP)

The server-side per-user limiter above catches runaway loops inside one instance; the edge rule below limits abusive IPs across all regions and cold starts.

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
| `Permissions-Policy` | `camera=(self), microphone=(self)` |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` |
| `Cross-Origin-Opener-Policy` | `same-origin` |
| `Cross-Origin-Resource-Policy` | `same-origin` |

The app document and assets also receive a strict CSP (`default-src 'self'` with hashed inline scripts, `script-src-attr 'none'`, `img-src 'self' data: blob: https://api.memegen.link`, `connect-src 'self' https://lightningzzz.us.auth0.com https://huggingface.co https://*.huggingface.co https://*.hf.co`, `frame-src 'self' https://lightningzzz.us.auth0.com`, `frame-ancestors 'none'`, and `'wasm-unsafe-eval'` for PDF.js decoders and the local Phonon-2 speech engine). The sandboxed frames `/artifact-frame.html` and `/game-frame.html` each get their own locked-down CSP (`default-src 'none'`, inline styles and scripts only, no network). Read the live values from [`vercel.json`](../vercel.json) instead of copying hashes into docs.

Why each piece is needed:

- `script-src` hashes (no `'unsafe-inline'` for scripts): one hash allows the inline pre-paint theme script in `index.html`, one allows the structured-data JSON-LD block, and the fixed `@vitejs/plugin-react` refresh preamble hash keeps `vercel dev` HMR working locally (it is not present in production HTML). If you edit either inline script or the JSON-LD block in `index.html`, or upgrade `@vitejs/plugin-react`, recompute the hashes:

  ```bash
  node -e "const html=require('fs').readFileSync('index.html','utf8');for(const m of html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/g)){console.log('sha256-'+require('crypto').createHash('sha256').update(m[1]).digest('base64'))}"
  ```

  and paste them into `vercel.json`.
- `'wasm-unsafe-eval'`: PDF.js image decoders (JPEG 2000 / JBIG2, bundled by `unpdf`) and the local Phonon-2 worker compile WebAssembly. Without it PDF text extraction still works through slower JS fallbacks, but voice input cannot start. It does **not** allow `eval()`.
- `script-src-attr 'none'`: blocks inline event-handler attributes (`onclick=...`); React attaches handlers through the DOM, so the app needs none.
- `Strict-Transport-Security`, `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Resource-Policy: same-origin` harden isolation; app assets and API calls are same-origin. The only outbound user-initiated asset download is the optional on-device Phonon-2 speech model from `huggingface.co` / its CDN (no user data is sent and audio never leaves the device). The app is deliberately **not** cross-origin isolated (no COEP): the vendored Phonon worker falls back to its single-threaded `pkg-st` build while WebGPU/WebGL still use the device GPU, so Auth0 frames and memegen images keep working. `microphone=(self)` is required for the composer mic; Settings › Mic shows the model, backend, load/unload and cached-model delete controls.
- `style-src 'unsafe-inline'`: KaTeX, mermaid and React inline `style` attributes.
- `img-src data: blob: https://api.memegen.link`: attachment thumbnails, character avatars and image previews are data and blob URLs, and the occasional `data-meme` card loads its image directly from the memegen CDN (canonical URLs only, checked by `isSafeMemeImageUrl` in `shared/memes.ts`; no cookies, no script, no `connect-src` needed). `media-src blob:` covers audio and video object URLs.
- **Model markdown and character avatars are allowlisted twice.** Before React renders assistant markdown, `shared/safe-url.ts` permits only `http(s)`, `mailto` and same-origin relative links, blocks `javascript:`/`data:`/protocol-relative/backslash URLs and control characters, and permits only raster base64 images plus `http(s)`/relative image paths (SVG data URLs rejected); unsafe links render as plain text and Mermaid runs with explicit `securityLevel: 'strict'`. `shared/avatar.ts` (used by the API schema and backup import guard) accepts only `pixel:<id>`, `/assets/personas/<safe file>` or bounded raster data URLs, and client requests strip `avatar` from persona payloads because the server never needs it. CSP remains the second layer.
- `worker-src 'self' blob:`: `browser-image-compression` and `canvas-confetti` spawn blob workers; `unpdf` and PDF.js run their fake worker in-thread; Shiki uses its JavaScript regex engine (no wasm). The local Phonon-2 engine runs in same-origin `/phonon/phonon-worker.js` (vendored from `unvop/phonon-2-web`, Apache-2.0; model FermionResearch/Phonon-2, CC BY 4.0, English-focused) and is loaded on demand from `public/phonon/`. Users can unload it from memory/GPU or delete the cached download in Settings › Mic without touching chats.
- `connect-src 'self' https://lightningzzz.us.auth0.com https://huggingface.co https://*.huggingface.co https://*.hf.co`: the SPA talks to its own `/api/*` and the Auth0 tenant (Universal Login redirects, PKCE token exchange and refresh token rotation), and the optional local mic model downloads once from Hugging Face (163.5 MB, cached in Cache Storage `nini-phonon-2-model-v1` after a complete download). When the frontend calls a Cloud Run backend directly, add the Cloud Run origin here too (and set `VITE_API_BASE_URL`). `frame-src 'self' https://lightningzzz.us.auth0.com` covers the SDK's silent-auth fallback. The tenant domain is public and hardcoded in `vercel.json`; update it if the tenant ever changes.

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

`server/tracing.ts` checks lazily before the first model call whether any of the four tracing flags (`LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_TRACING_V2`) is truthy (`true` or `1`) together with a non-empty API key (`LANGSMITH_API_KEY`, or legacy `LANGCHAIN_API_KEY`). When enabled it wires the env vars LangChain JS / LangSmith read (plus the legacy aliases; `LANGSMITH_PROJECT` falls back to `LANGCHAIN_PROJECT`, then `niniexambuddy`). Every model run is tagged with `purpose`, `tier`, `personaId` and `PROMPT_VERSION` through `sessionCallOptions` in `server/ai/model.ts`. When the call came from an authenticated request, the run metadata includes only `userIdHash` (`sha256(sub).slice(0, 16)`), a stable pseudonymous key for filtering traces without sending raw account ids, email or name to LangSmith. `LANGSMITH_ENDPOINT` is passed through untouched if your workspace is in another region.

Privacy: whenever any tracing flag is active, `server/tracing.ts` forces `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` (also wired to the legacy `LANGCHAIN_HIDE_INPUTS` and `LANGCHAIN_HIDE_OUTPUTS` aliases), so message text and image data URLs never leave the function. Runs, timings, token usage, tags and the pseudonymous `userIdHash` are still recorded. Payload capture only turns on if you explicitly set `LANGSMITH_HIDE_INPUTS=false` or `LANGSMITH_HIDE_OUTPUTS=false` (or the matching legacy alias), which is not recommended: chats can include minors and sensitive content. The key and trace payloads are never logged by app code.
