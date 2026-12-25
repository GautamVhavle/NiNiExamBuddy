# Architecture

NiNiExamBuddy is a static React SPA that talks to one stateless Hono API. The browser owns all data. The API is a pure request to stream transformer; it runs as a Vercel Function (`api/index.ts`) or as a Cloud Run container (`server/run.ts`).

```mermaid
flowchart LR
  subgraph Browser["Browser (local-first)"]
    UI["React 19 + Vite SPA"]
    DB[("IndexedDB / Dexie<br/>localStorage settings")]
    UI <--> DB
  end
  UI -->|"POST /api/chat, /api/quiz, /api/studio/*, /api/voice"| FN["Hono 5 API<br/>Vercel Function or Cloud Run"]
  FN -->|"LangChain.js + AI SDK 7"| MODEL["OpenCode Go<br/>DeepSeek"]
  FN -->|"ElevenLabs Flash v2.5"| VOICE["ElevenLabs TTS<br/>premade Hinglish voices"]
  FN -.->|"optional traces"| LS["LangSmith"]
```

## Runtime shape

- Every file in root `api/` becomes its own Vercel Function, so `api/index.ts` is the only one. Shared server code lives in `server/` and contracts live in `shared/`. `server/run.ts` exposes the same Hono app over Node with `@hono/node-server` for Cloud Run (`Dockerfile`, port `8080`); Vercel remains the fallback entrypoint during migration.
- The API is stateless: no chat state in function or container memory. The browser sends the budgeted context with every request and the API streams long responses (300 s limit). On Cloud Run the browser calls the service directly via `VITE_API_BASE_URL`; `CORS_ORIGINS` allowlists the Vercel frontend origin and `server/http/origins.ts` shares that allowlist with the cross-origin request guard.
- Provider details are isolated in `server/ai/models.ts` plus `OPENCODE_BASE_URL`, so switching providers is a one-file change. Models: `deepseek-v4.1-flash` (text + images, effort `none | low | high | max`) and `deepseek-v4-pro` (text only, effort `high | max`). Every provider request carries a `User-Agent` and `x-opencode-session`: the bare thread id for chat, and a purpose-scoped `threadId:purpose` key for side-calls/quiz/studio so they do not disturb the main prefix-cache lane (`shared/session-key.ts`); reasoning arrives in `reasoning_content`. Cache-hit tokens are parsed into reply `usage` (`server/ai/usage.ts`).
- `server/ai/chat-stream.ts` maps LangChain stream chunks directly to the AI SDK UI message stream. The optional `@langchain/langgraph` peer of `@ai-sdk/langchain` is not installed, so `toUIMessageStream` is not used.
- `server/http/` owns the boundary: `guard.ts` (JSON content type, rejects `Content-Encoding` other than identity, same-origin/CORS allowlist), `body.ts` (byte cap), `errors.ts` (safe `ApiErrorBody` + security headers), `rate-limit.ts` (bounded per-user fixed-window counters), `route-kit.ts` (`parseProtectedJson`: guard → auth → rate limit → body → zod), `origins.ts` and `sse.ts` (heartbeat SSE with cleanup).
- `server/ai/upstream.ts` centralizes provider error classification/log metadata and the abortable timeout signal used by chat, quiz, side-calls, studio and flashcards; it never logs provider messages.
- `src/lib/` splits API error parsing (`api-error.ts`), SSE transport (`sse.ts`), guards (`guards.ts`) and the client helpers (`api.ts`); `shared/safe-url.ts` and `shared/avatar.ts` are the frontend/security boundary helpers for markdown URLs and character avatars.
- `server/routes/voice.ts` streams Hinglish character speech from ElevenLabs (`eleven_flash_v2_5`, MP3; the low-cost model in `shared/voices.ts`) using `ELEVENLABS_API_KEY` server-side. The client sends cleaned reply text plus an allowlisted preset id from `shared/voices.ts`; raw provider voice ids, voice settings and the key never reach the browser.
- `shared/` holds types, zod schemas, tiers, built-in personas, limits, progress rules, prompt version, voice presets and token helpers used by both sides.
- **Local speech input** lives entirely in the browser: `src/features/mic/` downloads the 163.5 MB Phonon-2 model from Hugging Face in the background into Cache Storage (`nini-phonon-2-model-v1`), transfers the weights to the vendored module worker in `public/phonon/` (from `unvop/phonon-2-web`, Apache-2.0) for unpacking and live dictation, and auto-selects WebGPU/WebGL/CPU in the worker. Without cross-origin isolation the single-threaded `pkg-st` WASM is used while GPU backends remain available. Model metadata, download progress, load/unload and cached-model deletion live in Settings › Mic; the composer mic shows download progress inside the button and streams live partial/final text into the draft. No audio leaves the device, and only the model download metadata is stored locally. The Phonon-2 model is English-focused (CC BY 4.0), so Hinglish Hindi words may be missed.

## Chat request lifecycle

1. **Composer**: `sendMessage({ text, files })`. Images become `file` parts with compressed data URLs. Documents are extracted and stored in IndexedDB, then referenced through `metadata.attachments`.
2. **Transport**: `buildChatRequest()` assembles the request from `docs/ai-engineering.md` §4: clean history window, `compact` overflow candidates, `soul` via `selectSoulPayload`, `threadMemory`, `context` via `searchStudyMaterial`, `selfLearn` via `selectSelfLearnPayload` (§6.6), `learnFolderName`, `wantTitle`, `wantMemoryOps`, `wantLearnProbe` and the byte cap (≤ 3.8 MB, under Vercel's 4.5 MB limit). Persona avatars (up to ~200 KB of base64) are stripped by `shared/persona-wire.ts` before chat, quiz and studio requests.
3. **`POST /api/chat`**: byte cap, JSON content-type and same-origin guard, zod validation, `resolveModelChoice` (tier routing plus vision fallback), `assembleMessages()` (stable system prefix L0 to L3, including the optional L2c self-learning block, history, and L5 turn context with intent, study material and selected learner memories prepended to the last user message), `fitToBudget()` (returns per-layer token estimates), then `ChatDeepSeek.stream()` with `x-opencode-session`.
4. **Server stream**: writes one `source-document` part per context chunk first (so Sources and inline citations render immediately), then forwards reasoning and text UI chunks. After the text completes, side-calls run in parallel and emit `data-concept` (persisted), `data-title`, `data-threadMemory`, `data-memoryOps` and, when the client asked with `wantLearnProbe`, the transient `data-learnProbe` before `finish`, whose `messageMetadata` carries token usage (with cache read/write tokens), `contextSnapshot` (layer token breakdown, pressure, auto-compaction state) and prompt version. Side-call failures are swallowed; the main reply never fails because of a side-call.
5. **Client**: `onData` saves title, thread memory and memory ops (showing the memory chip), and shows the one-tap self-learning probe under the latest reply (saving one scoped note on tap, no second model call). `onFinish` persists messages (also on abort or error, marked interrupted) and records progress points.

## Context layers

What the model sees, in order (`docs/ai-engineering.md` §2):

| Layer | Content | Where | Changes |
| --- | --- | --- | --- |
| L0 | Core rules: role, language, NiNi Ladder teaching method, formatting, safety, style example | system | static per `PROMPT_VERSION` |
| L1 | Persona card: character soul, voice, catchphrases, accent | system | when the character changes |
| L2 | Learner profile: stable settings, language mix, roast/sarcasm level | system | rarely (settings edit) |
| L2b | Folder brief: learner-authored study context for the folder | system, after profile before self-learning | when the folder brief changes |
| L2c | Self-learning notes: scoped teaching preferences the learner chose | system, after folder brief before thread memory | when a probe is answered or notes are edited |
| L3 | Thread memory: rolling summary | system, last block | after compaction |
| L4 | History window | messages | every turn (append-only) |
| L5 | Turn context: intent, study material, selected memories and shaky concepts | prepended to the last user message server-side, never persisted | every turn |
| L6 | Current user text and images | last user message | every turn |

The prompt is ordered stable-prefix to volatile-suffix so provider prefix caching hits: L0 is byte-identical for every learner, L2 keeps only the rarely edited profile, and per-turn memories/study chunks/intent sit in L5. The Dimaag map renders the server-built context snapshot (same layer accounting) as a treemap with auto-compaction and cache-hit status. Precedence: safety and format rules, then learner soul, then persona, then turn intent.

## Budgets, compaction and retrieval

Per-tier token budgets (`shared/tiers.ts`, `docs/ai-engineering.md` §3). The client fits to them and the server re-checks with `fitToBudget`:

| Level | Soul | Thread memory | Folder brief | Self-learning | Study context | History | Output |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Chhota Recharge (`chhota`) | 400 | 500 | 240 | 120 | 4,000 | 8,000 | 2,000 |
| Medium Masala (`medium`) | 600 | 800 | 240 | 160 | 12,000 | 24,000 | 6,000 |
| Bada Packet (`bada`) | 800 | 1,000 | 240 | 200 | 16,000 | 32,000 | 8,000 |
| Topper Mode (`xl`) | 800 | 1,200 | 240 | 220 | 24,000 | 48,000 | 12,000 |
| Baahubali Brain (`baahubali`) | 1,000 | 1,500 | 240 | 260 | 48,000 | 96,000 | 16,000 |

- **Fit to budget** trims, in order: folder brief, self-learning block (last note line then whole block), older images, oldest history messages (never fewer than the last two), lowest-scoring study chunks, L5 selected memories, L5 shaky concepts, thread-memory concepts. L0, L1, the L2 profile and the last user message text are never trimmed. If the server trims, it emits `data-notice { kind: 'context-trimmed' }` and marks the snapshot trimmed.
- **Compaction** is incremental, anchored and cache-batch friendly. Messages up to `threadMemory.upToMessageId` are skipped from the active window. Below the high-water mark (80% of history tokens or 32 messages) the uncovered history is sent append-only. At the high-water mark the client schedules the oldest complete turns (~35% budget/count) as `compact` while keeping them in the current request; after the compaction side-call merges them into `ThreadMemory` and advances `upToMessageId`, the next request drops that batch in one step and resumes append-only prefix caching. If uncovered history cannot fit the window (legacy backlog or huge messages), the oldest overflow is compacted with the legacy thresholds instead. If compaction fails, the same messages are offered again on the next turn. The Dimaag map marks the turn as `ok`, `armed` (≥ 80% pressure or trimmed) or `compacted`.
- **Retrieval**: chunks are indexed lazily per scope with MiniSearch (fuzzy, prefix), queried with the newest user text, previous user text and last concept name, boosted for recently attached or pinned docs, deduplicated and merged for adjacent chunks from the same document, then emitted with `S1...` refs in order. With no docs in scope, search is skipped. Thread context stays scoped to the chat: shaky concepts, quiz focus, thread memory, attached docs and topic-specific memories never leak in from another chat. Folder Files uploads (`origin: 'folder'`) and the folder brief are shared with the chats of that folder; a doc attached in one chat (`origin: 'chat'`) stays in that chat even when it is listed in a shared folder.

## Side-calls, routing and endpoints

Side-calls (`server/ai/side-calls.ts`) use `deepseek-v4.1-flash` with reasoning off (`effort: 'none'`) and short timeouts: digest (concept tag, 8 s), title (8 s), compaction (10 s), memory ops (8 s), self-learning probe (8 s; only when the client asks with `wantLearnProbe`). Quiz uses flash for Chhota and Medium, and pro for Bada and up (high effort, 270 s). Studio uses one streamed build call (flash for Chhota/Medium, pro for Bada+, no reasoning, 14,000 output tokens, 230 s) with direct mechanic/style selection from prompt menus, plus an optional repair call (flash or the learner's pro pick, 150 s). Structured output tries `functionCalling`, retries once with `jsonMode`, then either drops the side-call or returns `UPSTREAM_ERROR`. Quiz drafts are zod-validated (including exactly one correct option) and regenerated once.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Liveness and app version: `{ "ok": true, "version": "0.1.0" }`. Public, needs no provider key. |
| `POST` | `/api/chat` | Streams a UI message response: reasoning, text, `source-document` parts, data parts, finish metadata. Requires a bearer token, JSON content-type and an allowed origin (same-origin or `CORS_ORIGINS`). |
| `POST` | `/api/quiz` | Generates a validated multiple-choice quiz (3 to 10 questions) and returns JSON. Same guard and auth as `/api/chat`. |
| `POST` | `/api/studio/generate` | Streams SSE events for a cheat sheet, mini game or one-page visualisation: `progress`, `done` (artifact with HTML) or `error`. Same auth. |
| `POST` | `/api/studio/revise` | Streams a revised artifact from a follow-up instruction. Same auth. |
| `POST` | `/api/studio/repair` | Streams a repaired artifact after the static check or the in-frame runtime reports a bug. Same auth. |
| `POST` | `/api/voice` | Streams `audio/mpeg` Hinglish speech for an allowlisted character voice preset (`{ text, voiceId }`, cleaned text capped at 2,800 chars). Same guard/auth/rate-limit pipeline; maps provider limits, busy and timeouts to safe Hinglish errors, aborts stalled streams after 30 s idle, and caps one clip at 8 MB. All model routes return `Cache-Control: no-store` + `X-Content-Type-Options: nosniff`; errors use the same safe headers and body shape. |

Every protected route calls `parseProtectedJson`: request guard first, then `requireUser` (`server/auth.ts`) verifies the `Authorization: Bearer <token>` Auth0 access token against the tenant JWKS (`RS256`, issuer and audience; tokens over 4096 chars rejected before JWT work), then the per-user rate-limit bucket, then bounded JSON + zod. Missing or invalid tokens answer `401 UNAUTHORIZED`; the verified user travels into every model call and LangSmith run metadata as a hashed id only. Each endpoint has its own quota bucket (`chat`, `quiz`, `studio`, `flashcards`, `voice`), returns `RateLimit-*` headers, and 429 + `Retry-After` when exhausted. Voice streaming has a per-clip byte cap and idle watchdog; SSE streams carry `Cache-Control: no-store, no-transform`, `X-Content-Type-Options: nosniff` and always detach abort listeners on finish/cancel.

Errors are returned as typed `ApiErrorBody` `{ error: { code, message } }` with user-safe Hinglish messages. Stack traces and upstream details never leave the function. Request logs contain ids, tier, persona id, image presence and counts only; never message text, attachments, soul, memories, keys, tokens or email.

## Data and privacy

- **Local-first by design:** IndexedDB (Dexie: notebooks, threads, messages, study docs and chunks, quizzes, concepts, progress events, memories, self-learning notes, personas, soul, cheat sheets, games, visuals, studio folders, plus an account-scoped `voiceClips` audio cache), Cache Storage (`nini-phonon-2-model-v1` for the optional local mic model) plus `localStorage` for settings. There is no server database. Sign-in is handled by Auth0 (Universal Login, Authorization Code + PKCE, refresh token rotation); the first account on a browser keeps the legacy `nini` database and unscoped keys, and every other account gets its own database and key prefix (`src/lib/user-scope.ts`, `docs/operations.md`).
- **Export, import and wipe:** Settings › Data & privacy exports a JSON backup (`DATA_SCHEMA_VERSION = 1`) including self-learning notes, imports with a validated merge, deletes chats, docs, memories or self-learning notes (and folder/thread deletion cascades to scoped notes), and wipes everything behind a typed confirmation. Generated voice clips are excluded from backups and cleared by the full wipe; the mic model cache is excluded from backups and managed separately in Settings › Mic (load, unload, delete). If storage is full or blocked (private mode), the app keeps working in memory and shows a persistent banner with an export shortcut instead of white-screening.
- **What leaves the device:** the Auth0 access token on every API call, the request body of model routes (`/api/chat`, `/api/quiz`, `/api/studio/*`): the current history window, soul payload, selected memories, selected self-learning notes (and the folder name for a probe), retrieved study chunks and attachments needed for that turn, and the cleaned reply text on `/api/voice` (sent to ElevenLabs for speech generation). Custom persona avatars stay on-device and are not included in API payloads. The only outbound request for local voice input is downloading the Phonon-2 model file from Hugging Face when the learner first enables the mic; microphone audio is processed entirely in the browser worker and never leaves the device. Nothing is stored server-side; generated voice clips and the mic model are cached only in the browser. Auth0 handles login (the app never sees your password). When LangSmith tracing is enabled, run metadata includes only a one-way hashed account id (`userIdHash`) and never raw sub, email or name, while inputs and outputs stay hidden. Vercel Web Analytics records cookieless page-view events for the public site; it never receives chats, documents, memories or soul data.
- **Memory hygiene:** the prompt forbids storing sensitive categories, the server runs a deny-list regex over memory `add`/`update` text and over self-learning probe insights (the client repo checks the same list before writing), and learners can view, edit, pin, pause, delete or wipe everything NiNi remembers, including self-learning notes in Settings › Self-learning. The app never asks for age, school, location, contact details or sensitive categories.
- **Tracing is off by default** and, when enabled, hides inputs and outputs so message content is not captured.

See [`docs/ai-engineering.md`](ai-engineering.md) for prompt architecture and budgets, [`docs/operations.md`](operations.md) for setup, security headers, rate limiting and deployment, and [`docs/design-system.md`](design-system.md) for UI contracts.
