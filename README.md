# NiNiExamBuddy

> **Padhai, but make it a roast.** 🦉✏️

A local-first, Hinglish study buddy for Gen Z students. NiNi (and five other characters) break every concept down step by step with desi analogies from *your* interests, jugaad mnemonics and one check question — while roasting the syllabus, never you. Replies stream on a ruled rough-copy sheet with live reasoning, photos and PDFs work out of the box, and your "soul" and memories follow you across every character.

**Deployment target:** <https://niniexambuddy.vercel.app> — Phase 10 implemented; launch verification pending (Vercel env + production check).

- **Hinglish, Roman script** — sarcastic-but-kind, exam-brain friendly, never insulting the learner. Flip *Seedha mode* in Settings when jokes aren't welcome.
- **Local-first** — no accounts, no server database. Chats, documents, your learner soul, memories and progress live in the browser's IndexedDB; export, import or wipe everything anytime.
- **Learning that sticks** — "Pehle intro" soul onboarding, transparent long-term memory with *Bhool ja*, misconception-hunting quizzes, feedback stamps that change the explanation, and Dimaag Points that celebrate effort instead of guilt-tripping.
- **Phones first** — 44 px touch targets, safe areas, six "Rough Copy" themes and motion that respects reduced-motion preferences.

**Contents:** [Features](#features) · [Tech stack](#tech-stack) · [Setup and local development](#setup-and-local-development) · [Deployment](#deployment) · [Architecture](#architecture) · [Repository layout](#repository-layout) · [Asset replacement guide](#asset-replacement-guide) · [Docs, agents and skills](#docs-agents-and-skills)

## Features

### Chat

- Streaming replies with a live reasoning trace ("Dimaag chal raha hai…" → "Soch liya (3s)") that can be hidden in Settings › Chat ka mood.
- Top-notch markdown via Streamdown: KaTeX math (`$…$`, `$$…$$`), Shiki-highlighted code blocks, GFM tables and mermaid diagrams. Sparse **bold** renders as a highlighter swipe in the current character's accent colour.
- Composer with character and level pickers, Enter-to-send option, follow-up suggestion chips, stop (*Bas kar*) and regenerate (*Phir se try kar*). Partial replies from aborted/errored streams are persisted and marked interrupted.
- Feedback stamps on every reply: *Samajh aa gaya* 😎 (+1 concept score, +5 Dimaag Points once per reply, highlights the quiz chip), *Thoda simple karo* 🥲 (asks for a re-explain in a new way) and *Bouncer gaya* 💀 (asks for an ELI5 rewind). Switching stamps applies only the delta.
- Idle nudges when a chat goes quiet ("Kya hua, dimaag ka WiFi disconnect?") — can be turned off.

### Photos and study material

- Photo questions via camera, gallery, paste or drag-and-drop. Images are compressed client-side (max edge 1600 px, JPEG ~0.82, up to 4 per message) and sent to the vision model. Text-only levels (Bada Packet and above) silently fall back to a vision-capable model for image turns and show a small notice instead of failing.
- PDF, DOCX and TXT/MD documents are extracted **in the browser** (`unpdf` per page, `mammoth`, plain text), capped, chunked (~1,200 chars with 200-char overlap) and indexed with MiniSearch for per-turn retrieval.
- Scanned/image-only PDFs get a "Ye scanned lag raha hai" hint with a one-tap *Pages ko photo bana ke bhej* action (first 4 pages as photos).
- Sources list plus inline `[S#]` citation hover cards, rendered from standard `source-document` parts.
- **Mera Stash** — the study library: uploaded documents with page/chunk counts and notebook/thread links; open, search and delete. Docs linked to a chat are automatically in scope for retrieval.

### Soul, memory and the learning loop

- **"Pehle intro"** — a 9-step first-run onboarding (name, how to address you, class/exam stage, strong and scary subjects, interests, learning style, Hinglish mix, exam goal/date, default buddy) that writes the learner soul used by every character, seeds starter memories and opens a personalised welcome chat. Re-runnable from Settings › Tu.
- **Long-term memory** — short Hinglish facts (≤ 120 chars, max 60) added mem0-style on a cadence (first turn of a new thread, every 4th user turn, and right after a feedback stamp) with a server-side deny-list for sensitive categories. Every save shows under the reply as a "🧠 Yaad rakh liya: …" chip with **Bhool ja**; memories can be added, edited, pinned, paused or wiped in Settings › Yaadein.
- **Characters** — six built-ins: NiNi 🦉, Sharma Ji Ka Beta 🤓, Kota Wale Bhaiya 🧑‍🏫, Dadi Maa 👵, Jugaadu Senior 😎 and Filmy Director 🎬. The character studio (*Apna character bana*) lets you create your own, remix a built-in, tune soul/voice/sarcasm/analogy worlds/catchphrases/greeting/accent, test in a live preview chat, and import/export portable JSON character cards (`nini-character` v1).
- **Levels, not model names** — Chhota Recharge (S) · Medium Masala (M, default) · Bada Packet (L) · Topper Mode (XL) · Baahubali Brain (XXL). Each level sets token budgets and model/effort routing; Baahubali Brain also turns on teach mode.
- **Auto-titles, suggestions and compaction** — the first exchange titles the chat; side-calls emit follow-up suggestions and a concept name; long chats compact incrementally into a rolling thread memory, shown as thread markers (with rewind) alongside a "Dimaag meter" for context used.
- **Quiz ("Quiz le mera")** — 3–10 non-obvious MCQs (default 5) generated from the current chat and study material. Wrong options are real misconceptions, one-tap hints nudge before revealing, per-option explanations roast the mistake (never the learner), and the report card shows the circled score with *Galtiyan samjha*, *Ek aur round* and *Share* (copies a text summary). Quiz misses update mastery and may save "struggle" memories.
- **Progress** — streaks, Dimaag Points, ranks (Backbencher → Class Monitor → Topper → Sharma Ji Ka Beta Level → Aryabhatta Mode), a concept mastery map and quiz history. Celebratory by design; gamification can be hidden in Settings.

### Settings and look & feel

- Nine sections: Tu (profile/soul), Yaadein (memory), Characters, Levels, Look & feel, Chat ka mood, Padhai goals, Data & privacy, About. Every change saves instantly — there is no Save button.
- **Look & feel** — six themes (Rough Copy, Raat 2 Baje, Chalk & Duster, Bubblegum Backbencher, Mango Lassi, Diwali Dhamaka) plus `system`, font size (sm/md/lg), density (cozy/compact), chat width (focused/wide), highlighter toggle, motion (full/reduced, also respecting the OS setting) and haptics.
- **Chat ka mood** — show reasoning, Enter-to-send, suggestions, idle nudges and copy tone (Masti / Seedha).
- **Data & privacy** — storage health and usage, JSON export, validated merge import, delete-all for chats/docs/memories, and a typed-confirm ("haan pakka") wipe.
- **About** — app version from `/api/health`, `PROMPT_VERSION`, credits, keyboard shortcuts and links.
- PWA-lite: `public/manifest.webmanifest` + icons and Apple touch icon for an installable standalone feel (no service worker).

## Tech stack

| Layer | Choices |
| --- | --- |
| Frontend | React 19, Vite 8, TypeScript 7 (strict), Tailwind CSS v4, shadcn/ui (Base UI) + AI Elements composition patterns, Motion, Streamdown (+ KaTeX math, Shiki code, mermaid), Dexie (IndexedDB), Zustand, React Router 8 |
| Backend | One Vercel Function (`api/index.ts`, Node.js runtime, `maxDuration` 300) exporting a Hono 5 app; zod 4 validation at the boundary |
| AI | AI SDK 7 (`ai`, `@ai-sdk/react`), LangChain.js (`@langchain/deepseek` with the OpenCode Go base URL), optional LangSmith tracing |
| Retrieval & files | MiniSearch, `unpdf`, `mammoth`, `browser-image-compression` — all client-side |
| Deploy | Vercel project `niniexambuddy`, connected to GitHub `GautamVhavle/NiNiExamBuddy`; pushes to `main` auto-deploy |

## Setup and local development

### Prerequisites

- Node.js `^20.19.0 || >=22.12.0` (what Vite 8 supports; Node 22+ recommended — this repo was developed on Node 24).
- npm.
- [Vercel CLI](https://vercel.com/docs/cli) for full-stack local dev (`npm i -g vercel`, or prefix commands with `npx vercel`).

### Install and configure

```bash
npm install
cp .env.example .env.local
# then open .env.local and fill in OPENCODE_API_KEY
```

`.env.local` is gitignored — never commit it or paste the key anywhere else. Only `OPENCODE_API_KEY` needs a real value locally; the other variables in `.env.example` already have safe defaults.

### Run locally

```bash
# full stack: Vite frontend + /api Vercel Functions on http://localhost:3000
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000

# frontend only — /api routes will not exist, so chat and quiz calls fail
npm run dev
```

> **Heads-up:** Vercel CLI 53.x does **not** read `.env.local` itself. Export the variables before `vercel dev` as shown above, or copy `.env.local` to `.env` (also gitignored). Use `vercel dev` for any API work and for the prompt smoke check.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (frontend only) |
| `vercel dev --yes --listen 3000` | Vite dev server + `/api/*` Vercel Function locally (with env exported first) |
| `npm run typecheck` | `tsc -b` across the app, node and api tsconfigs |
| `npm run lint` | oxlint |
| `npm run build` | typecheck + production build to `dist/` |
| `npm run preview` | serve the production build locally |
| `npx tsx scripts/smoke-chat.ts` | manual prompt smoke check against `http://localhost:3000/api/chat` |
| `npx tsx scripts/smoke-chat.ts --matrix` | 6 built-in personas × 3 representative cases + heuristic rubric summary |

### Prompt smoke check

`scripts/smoke-chat.ts` is a manual, print-only prompt check (not a test suite). It needs `vercel dev` running on port 3000 with `.env.local` loaded:

```bash
set -a; . ./.env.local; set +a; vercel dev --yes --listen 3000
# in another terminal:
npx tsx scripts/smoke-chat.ts            # the 8 cases from docs/ai-engineering §12
npx tsx scripts/smoke-chat.ts --matrix   # 6 built-in personas × 3 cases: concept ladder, stress/warm safety, re-explain
```

The matrix prints each reply plus a compact heuristic rubric summary (ladder sections, check question, math format, Hinglish, persona voice hints, safety flags). Bump `PROMPT_VERSION` in `shared/prompt-version.ts` whenever prompt text changes, and re-run the smoke check.

### Environment variables

Set these in `.env.local` for local `vercel dev` and in Vercel project settings for deployments. Never use a `VITE_*` prefix for anything secret — Vite inlines those into the browser bundle.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `OPENCODE_API_KEY` | Yes (server) | — | Provider key for OpenCode Go. Read lazily in `server/env.ts`; never logged or sent to the client. |
| `OPENCODE_BASE_URL` | No | `https://opencode.ai/inference/go/openai/v1` | OpenAI-compatible base URL (OpenCode Go). Change it to swap providers. |
| `APP_VERSION` | No | `0.1.0` | Version returned by `/api/health` and shown in Settings › About. |
| `LANGSMITH_TRACING` | No | `false` | Set to `true` (together with an API key) to enable LangSmith tracing. Any of `LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING` or `LANGCHAIN_TRACING_V2` being truthy enables it. |
| `LANGSMITH_API_KEY` | No | — | LangSmith API key. |
| `LANGSMITH_PROJECT` | No | `niniexambuddy` | LangSmith project name. |
| `LANGSMITH_ENDPOINT` | No | LangSmith default | Passed through untouched for workspaces in another region. |
| `LANGSMITH_HIDE_INPUTS` / `LANGSMITH_HIDE_OUTPUTS` | No | `true` | Hide message content from traces; only a literal `false` turns capture on (not recommended — chats can include minors and sensitive content). |

Legacy `LANGCHAIN_TRACING_V2` / `LANGCHAIN_TRACING` / `LANGCHAIN_API_KEY` / `LANGCHAIN_PROJECT` / `LANGCHAIN_HIDE_INPUTS` / `LANGCHAIN_HIDE_OUTPUTS` aliases are also honoured by the tracing hook — any of the four tracing flags works with either `LANGSMITH_API_KEY` or `LANGCHAIN_API_KEY`. Tracing details are in [Optional LangSmith tracing](#optional-langsmith-tracing).

## Deployment

- The Vercel project is **`niniexambuddy`** (<https://niniexambuddy.vercel.app>), connected to GitHub repo `GautamVhavle/NiNiExamBuddy`. Pushes to `main` auto-deploy via the Vercel Git integration; `vercel --prod` deploys manually.
- Add the provider key yourself — agents never handle the raw key — for **both** production and preview environments:

  ```bash
  vercel env add OPENCODE_API_KEY production
  vercel env add OPENCODE_API_KEY preview
  ```

  `vercel env ls` lists variable names and their environments, not values. Add optional variables (`OPENCODE_BASE_URL`, `LANGSMITH_*`, `APP_VERSION`) the same way.
- Health check (needs no provider key):

  ```bash
  curl -s https://niniexambuddy.vercel.app/api/health
  # {"ok":true,"version":"0.1.0"}
  ```

- Edge abuse protection (a Vercel Firewall rate-limit rule for `/api/*`) is a dashboard/CLI step documented under [Abuse protection](#abuse-protection).

## Architecture

NiNiExamBuddy is a static SPA that talks to **one** stateless Vercel Function. The browser owns all data; the function is a pure request → stream transformer.

```
Browser (React SPA + IndexedDB/Dexie)
   │  POST /api/chat   (streaming UI message stream)
   │  POST /api/quiz   (JSON)
   ▼
api/index.ts  →  server/app.ts (Hono, basePath /api)
   ├── GET  /api/health
   ├── POST /api/chat   → server/ai/chat-stream.ts
   └── POST /api/quiz   → server/ai/prompts/quiz.ts
            │
            ▼
   OpenCode Go (deepseek-v4.1-flash / deepseek-v4-pro) via @langchain/deepseek
```

- Every file in root `api/` becomes its own Vercel Function, so `api/index.ts` is the only one; shared server code lives in `server/` and contracts in `shared/`.
- The function is stateless: it keeps no chat state in memory. The browser sends the budgeted context with every request, and the function streams long LLM responses (limit: 300 s, 250 MB uncompressed bundle on Hobby).
- Provider details are isolated in `server/ai/models.ts` + `OPENCODE_BASE_URL`, so switching providers is a one-file change. Models: `deepseek-v4.1-flash` (text + images, effort `low | high | max`) and `deepseek-v4-pro` (text only, effort `high | max`). Every request to the provider carries a `User-Agent` and `x-opencode-session: <threadId>`; reasoning arrives in `reasoning_content`.
- `server/ai/chat-stream.ts` maps LangChain stream chunks directly to the AI SDK UI message stream (the optional `@langchain/langgraph` peer of `@ai-sdk/langchain` is not installed, so `toUIMessageStream` is not used).

### Request lifecycle (chat)

1. **Composer** → `sendMessage({ text, files })`. Images become `file` parts with compressed data URLs; documents are extracted and stored in IndexedDB, then referenced via `metadata.attachments`.
2. **Transport** → `buildChatRequest()` (`docs/ai-engineering.md` §4): clean history window · `compact` overflow candidates · `soul` via `selectSoulPayload` · `threadMemory` · `context` via `searchStudyMaterial` · `wantTitle` · `wantMemoryOps` · byte cap (≤ 3.8 MB, under Vercel's 4.5 MB limit).
3. **`POST /api/chat`** → `readJsonBody` byte cap → JSON content-type + same-origin guard → zod validation → `resolveModelChoice` (level routing plus vision fallback) → `assembleMessages()` (stable system prefix L0–L3, history, and the L5 turn context prepended to the last user message) → `fitToBudget()` → `ChatDeepSeek.stream()` with `x-opencode-session`.
4. **Server stream** → writes one `source-document` part per `context` chunk first (so Sources and inline citations render immediately), then forwards reasoning/text UI chunks. After the text completes, the side-calls run in parallel and emit `data-suggestions`, `data-concept` (persisted), `data-title`, `data-threadMemory` and `data-memoryOps` (transient) **before** `finish`, whose `messageMetadata` carries token `usage`. Side-call failures are swallowed — the main reply never fails because of a side-call.
5. **Client** → `onData` saves title, thread memory and memory ops (showing the memory chip); `onFinish` persists messages (also on abort/error, marked interrupted) and records progress points.

### Context layers

What the model sees, in order (`docs/ai-engineering.md` §2):

| Layer | Content | Where | Changes |
| --- | --- | --- | --- |
| L0 | Core rules (role, language, NiNi Ladder teaching method, formatting, safety, style example) | system | per `PROMPT_VERSION` |
| L1 | Persona card (character soul, voice, catchphrases, accent) | system | when character changes |
| L2 | Learner soul (profile + selected memories + shaky concepts) | system | rarely |
| L3 | Thread memory (rolling summary) | system, last block | after compaction |
| L4 | History window | messages | every turn (append-only) |
| L5 | Turn context: intent + study material | prepended to the last user message server-side, never persisted | every turn |
| L6 | Current user text + images | last user message | every turn |

The prompt is ordered stable-prefix → volatile-suffix so provider prefix caching hits, and per-turn data (retrieved chunks, intent) never enters the system prompt. Precedence: safety & format rules → learner soul → persona → turn intent.

### Budgets, compaction and retrieval

Per-level token budgets (from `docs/ai-engineering.md` §3; the client fits to them and the server re-checks with `fitToBudget`):

| Level | Soul | Thread memory | Study context | History | Output |
| --- | --- | --- | --- | --- | --- |
| Chhota Recharge (`chhota`) | 400 | 500 | 4,000 | 8,000 | 2,000 |
| Medium Masala (`medium`) | 600 | 800 | 12,000 | 24,000 | 6,000 |
| Bada Packet (`bada`) | 800 | 1,000 | 16,000 | 32,000 | 8,000 |
| Topper Mode (`xl`) | 800 | 1,200 | 24,000 | 48,000 | 12,000 |
| Baahubali Brain (`baahubali`) | 1,000 | 1,500 | 48,000 | 96,000 | 16,000 |

- **Fit to budget** trims (first → last): older images → oldest history messages (never fewer than the last 2) → lowest-scoring study chunks → unpinned memories → thread-memory concepts. L0, L1 and the last user message are never trimmed. If the server had to trim, it emits `data-notice { kind: 'context-trimmed' }`.
- **Compaction** is incremental and anchored: messages outside the window are offered as `compact` input, and the compaction side-call merges them into the previous `ThreadMemory` (`summary`, `concepts`, `struggles`, `openLoops`, `upToMessageId`). If compaction fails the overflow is simply offered again next turn.
- **Retrieval**: chunks are indexed lazily per scope with MiniSearch (fuzzy, prefix), queried with the newest user text + previous user text + last concept name, boosted for recently attached or pinned docs, deduplicated/merged for adjacent chunks from the same doc, and emitted with `S1…` refs in order. With no docs in scope, search is skipped.

### Side-calls, model routing and API endpoints

Side-calls (`server/ai/side-calls.ts`) all use `deepseek-v4.1-flash` at low effort with short timeouts: digest (suggestions + concept, 15 s), title (15 s), compaction (20 s), memory ops (15 s). Quiz uses flash for Chhota/Medium and pro for Bada+ at high effort (90 s). Structured output tries `functionCalling`, retries once with `jsonMode`, then either drops (side-calls) or returns `UPSTREAM_ERROR` (quiz); quiz drafts are zod-validated (including "exactly one correct option") and regenerated once.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness + app version: `{ "ok": true, "version": "0.1.0" }`. Needs no provider key. |
| `POST` | `/api/chat` | Streams a UI message response (reasoning + text, `source-document` parts, data parts, finish metadata). Requires `Content-Type: application/json` and same-origin. |
| `POST` | `/api/quiz` | Generates a validated multiple-choice quiz (3–10 questions) and returns JSON. Same guard as `/api/chat`. |

Errors are returned as typed `ApiErrorBody` `{ error: { code, message } }` with user-safe Hinglish messages — never stack traces or upstream details. Request logs contain ids, tier, persona id, image presence and counts only; never message text, attachments, soul, memories or keys.

### Data and privacy

- **Local-first by design:** the browser's IndexedDB (Dexie: notebooks, threads, messages, study docs/chunks, quizzes, concepts, progress events, memories, personas, soul) plus `localStorage` for settings. There are no accounts, auth or server database.
- **Export / import / wipe:** Settings › Data & privacy exports a JSON backup (`DATA_SCHEMA_VERSION = 1`), imports with a validated merge, and can delete chats/docs/memories or wipe everything behind a typed confirmation. If storage is full or blocked (private mode), the app keeps working in memory and shows a persistent banner with an export shortcut instead of white-screening.
- **What leaves the device:** only the request body of `/api/chat` and `/api/quiz` — the current history window, soul payload, selected memories, retrieved study chunks and attachments needed for that turn. Nothing is stored server-side.
- **Memory hygiene:** the prompt forbids storing sensitive categories, the server runs a deny-list regex over memory `add`/`update` text, and learners see, edit, delete, pause or wipe everything NiNi remembers. NiNiExamBuddy never asks for age, school, location, contact details or sensitive categories.
- **Tracing is off by default** and, when enabled, hides inputs and outputs so message content is not captured.

### Abuse protection

The API is one stateless function (`api/index.ts`) that wraps the boundary with `readJsonBody` (a 3.8 MB request-body cap, under Vercel's 4.5 MB limit) and zod validation before any model call. Both paid model routes (`POST /api/chat`, `POST /api/quiz`) also require `Content-Type: application/json` (415 otherwise) and reject cross-origin browser requests (`Origin` must match the request host and `Sec-Fetch-Site` must be `same-origin` or `none`; 403 otherwise), so a third-party page cannot spend provider quota with a simple `text/plain` POST. Non-browser callers that send no `Origin`/`Sec-Fetch-Site` (curl, scripts) are still allowed. There is no server database, no auth and no in-memory rate-limit store, so edge abuse protection lives in Vercel's firewall. **Apply these yourself** (agents never touch your Vercel account).

#### Rate-limit `/api/*` in Vercel Firewall (recommended: 30 req/min per IP)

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

#### Vercel BotID — not enabled (documented, skipped)

Vercel BotID is an invisible CAPTCHA for high-value endpoints. Current docs (checked 2026-12) do support non-Next.js projects: install the `botid` package, call `initBotId({ protect: [{ path: '/api/chat', method: 'POST' }, { path: '/api/quiz', method: 'POST' }] })` from `botid/client/core` during app initialization, and call `checkBotId()` from `botid/server` in the Node function before handling the request (Basic validation is free on all plans; Deep Analysis is Pro, $1 per 1,000 calls).

It is **not wired in this repo** because:

- It requires adding the `botid` npm dependency (and the client challenge script), and this task freezes `package.json` — no new deps were allowed.
- It only works end-to-end on Vercel deployments, blocks plain `curl`/script traffic to protected routes in production by design, and returns `isBot: false` in local development, so the smoke script would need bypass handling for production testing.
- The rate-limit rule above (plus WAF managed bot rules in the dashboard) already covers the cheap abuse cases for this app's single stateless function.

To enable it later: `npm i botid`, add `initBotId` in the app entry (for both `/api/chat` and `/api/quiz` POST), and call `checkBotId()` in `server/routes/chat.ts` and `server/routes/quiz.ts`, returning a 403 `ApiErrorBody` when `isBot` is true. Reference: <https://vercel.com/docs/botid/get-started>.

### Security headers and CSP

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

### Optional LangSmith tracing

Tracing is **off by default** — no env change, no network calls and no behavior change when unset. To enable it (for debugging only):

```bash
# .env.local (local) or Vercel env vars (production) — never commit the key
LANGSMITH_TRACING=true
LANGSMITH_API_KEY=ls__...
LANGSMITH_PROJECT=niniexambuddy   # optional, this is the default
```

`server/tracing.ts` checks lazily before the first model call whether any of the four tracing flags (`LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGCHAIN_TRACING`, `LANGCHAIN_TRACING_V2`) is truthy (`true` or `1`) together with a non-empty API key (`LANGSMITH_API_KEY`, or legacy `LANGCHAIN_API_KEY`). When enabled it wires the env vars LangChain JS / LangSmith read (`LANGSMITH_TRACING`, `LANGSMITH_TRACING_V2`, `LANGSMITH_API_KEY`, `LANGSMITH_PROJECT`, plus the legacy `LANGCHAIN_TRACING`, `LANGCHAIN_TRACING_V2`, `LANGCHAIN_API_KEY` / `LANGCHAIN_PROJECT` aliases; `LANGSMITH_PROJECT` falls back to `LANGCHAIN_PROJECT`, then `niniexambuddy`). Every model run is tagged with `purpose`, `tier`, `personaId` and `PROMPT_VERSION` via `sessionCallOptions` in `server/ai/model.ts`. `LANGSMITH_ENDPOINT` is passed through untouched if your workspace is in another region.

Privacy: whenever any tracing flag is active, `server/tracing.ts` forces `LANGSMITH_HIDE_INPUTS=true` and `LANGSMITH_HIDE_OUTPUTS=true` (also wired to the legacy `LANGCHAIN_HIDE_INPUTS` / `LANGCHAIN_HIDE_OUTPUTS` aliases), so message text and image data URLs never leave the function — runs, timings, token usage and tags are still recorded. Payload capture only turns on if you explicitly set `LANGSMITH_HIDE_INPUTS=false` / `LANGSMITH_HIDE_OUTPUTS=false` (or the matching legacy alias) — not recommended: chats can include minors and sensitive content. The key and trace payloads are never logged by app code.

## Repository layout

```
PLAN.md                     10-phase implementation plan, Appendix A asset prompts, Follow-ups list
docs/                       design system, AI engineering, AI Elements contract, copy deck, vendored shadcn docs
api/index.ts                the only Vercel Function — exports the Hono app
server/
  app.ts env.ts tracing.ts  Hono app (basePath /api), lazy env, optional LangSmith tracing
  http/                     body.ts (byte cap), errors.ts (ApiErrorBody), guard.ts (JSON + same-origin)
  routes/                   health.ts, chat.ts, quiz.ts
  ai/                       models.ts, model.ts, context.ts, chat-stream.ts, side-calls.ts, safety.ts
    prompts/                version.ts, system.ts, persona.ts, soul.ts, side-calls.ts, quiz.ts
shared/                     contracts shared by client + server: types, zod schemas, tiers, personas, limits, tokens, progress, prompt version
scripts/smoke-chat.ts       manual prompt smoke check (not a test suite)
src/
  app/                      router, providers, theme runtime
  copy/                     all Hinglish UI strings (copy deck) + pickLine rotation
  components/               ui/ (shadcn Base UI), brand/ (Rough Copy objects), layout/ (primitives)
  features/                 shell, chat, study, soul, memory, personas, tiers, quiz, progress, settings, dev (KitchenSink)
  lib/                      db.ts (Dexie + export/import), repos/, api.ts, motion.ts, highlighter.tsx, utils.ts
  stores/                   settings.ts (Zustand), command-search.ts
  styles/                   themes.css (6 themes), typeset.css
  hooks/
public/
  assets/                   placeholder art (see Asset replacement guide) — replace in place
  manifest.webmanifest      PWA-lite manifest (no service worker)
vercel.json                 security headers + CSP, SPA rewrites, function maxDuration 300
```

`src/features/dev/KitchenSink.tsx` renders every primitive, brand component and state at `/dev/kitchen-sink` (dev builds only) with theme, width and reduced-motion switchers. Every UI component/state is added there before shipping.

## Asset replacement guide

All art under `public/assets/` ships as placeholders created in Task 2.2. Replace them **in place, keeping the exact paths and filenames** — components reference these paths directly, so swapping art is completely code-free. After replacing, run `npm run build` to confirm nothing is missing.

| Path(s) | Used for | Format |
| --- | --- | --- |
| `public/assets/nini/{default,thinking,smug,shocked,sleepy,peek}.svg` | NiNi's mascot states (chat empty state, reasoning, onboarding, empty states) | SVG (or PNG) |
| `public/assets/personas/{sharma-ji-ka-beta,kota-bhaiya,dadi,jugaadu-senior,filmy-bhai}.svg` | Built-in character avatars | SVG |
| `public/assets/personas/custom-1.svg` … `custom-6.svg` | Preset avatars for user-made characters | SVG |
| `public/assets/empty/{desk,memory,library,progress}.svg` | Empty states for chat, memory, Mera Stash and progress | SVG (or PNG) |
| `public/assets/onboarding/{hello,done}.svg` | "Pehle intro" intro and finish screens | SVG (or PNG) |
| `public/assets/quiz/{stamp-backbencher,stamp-average,stamp-topper,stamp-sharma}.svg` | Quiz report-card stamps | SVG (or PNG) |
| `public/assets/ranks/{backbencher,monitor,topper,sharma,aryabhatta}.svg` | Rank badges | SVG (or PNG) |
| `public/assets/icon-512.png` | PWA manifest icon | 512×512 PNG |
| `public/assets/apple-touch-icon.png` | Apple touch icon | 180×180 PNG |
| `public/assets/og.png` | Social preview (Open Graph / Twitter) | 1200×630 PNG |

Guidelines (from `PLAN.md` Appendix A):

- Characters/avatars: SVG, or 1024² PNG with a transparent background exported to 256² for avatars.
- Every art prompt in Appendix A should be appended with the shared style suffix: *"flat sticker illustration, thick 6px black ink outline, slight hand-drawn wobble, notebook doodle style, limited palette of Reynolds-pen blue #2743D6, highlighter yellow #FFE14D, highlighter pink #FF8AC2, highlighter green #7BE495 and white, subtle white sticker border, transparent background, no text, centered, Indian student culture, Gen Z humour"*.
- The full per-file image-generation prompts live in [`PLAN.md`](PLAN.md) Appendix A.

## Docs, agents and skills

- [`PLAN.md`](PLAN.md) — the 10-phase product and implementation plan (all phases implemented; Phase 10 launch verification pending — Vercel env + production check), Appendix A asset prompts, and the Follow-ups list for optional polish.
- [`docs/design-system.md`](docs/design-system.md) — "Rough Copy" tokens, motion system, signature interactions, layout primitives, accessibility rules, component inventory and screen specs. Mandatory for `src/**`.
- [`docs/ai-elements.md`](docs/ai-elements.md) — **mandatory** AI Elements / shadcn composition contract for every chat surface; upstream docs are vendored in [`docs/vendor/shadcn/`](docs/vendor/shadcn/README.md).
- [`docs/copy-deck.md`](docs/copy-deck.md) — the interface humour system (rotation, personalisation, Seedha mode) and every screen's Hinglish copy.
- [`docs/ai-engineering.md`](docs/ai-engineering.md) — context architecture, token budgets, compaction, soul and long-term memory, retrieval, model routing, exact prompts, built-in characters and safety rules. Mandatory for `server/ai/**` and client context code.
- [`.github/copilot-instructions.md`](.github/copilot-instructions.md) — repo-wide context and current phase.
- `.github/instructions/` — file-scoped rules: [`frontend.instructions.md`](.github/instructions/frontend.instructions.md) (`src/**`), [`api.instructions.md`](.github/instructions/api.instructions.md) (`api/**`, `server/**`), [`ai.instructions.md`](.github/instructions/ai.instructions.md) (prompts, context, memory).
- `.github/agents/` — NiNi Orchestrator, NiNi Builder and NiNi Reviewer agent definitions.
- `.github/skills/` — project Agent Skills (shadcn/ui, UI/UX & motion, LangChain, Hono, Vercel, planning and architecture); `.agents/skills` is a symlink for cross-agent compatibility and `skills-lock.json` tracks sources.
  - Update: `npx skills update`
  - Restore: `npx skills install`
- `.mcp.json` — MCP servers for Copilot: Context7 (Vercel, Hono, shadcn/ui, React, Motion…), `langchain-docs` and `langchain-reference`.

**Testing is intentionally deferred.** This repo does not ship a test framework or test files; verification is `npm run typecheck && npm run lint && npm run build`, the manual prompt smoke check (`scripts/smoke-chat.ts`), and screen checks across themes and viewports (360–390 px and 1440 px) under `vercel dev`.
