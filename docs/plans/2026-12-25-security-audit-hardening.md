# Security, Bug & Organization Audit — Implementation Plan

> **For agentic workers:** Execute the tasks below in order. Every task ends with a checkable verification step. Steps use `- [ ]` checkboxes for tracking.

**Goal:** Close the concrete security/reliability gaps found in the December 25 audit, consolidate duplicated backend boundary code, harden frontend URL/data handling, add fast unit/CI verification, refresh docs, and rebuild the graphify knowledge graph.

**Architecture:** Keep the stateless Hono API and local-first SPA unchanged in shape. Add two deep server modules — `server/http/route-kit.ts` (guard → auth → rate limit → bounded JSON → zod) and `server/ai/upstream.ts` (provider error classification + timeout signal) — and a small bounded in-memory rate limiter as defense-in-depth behind the documented edge firewall. On the frontend, put reusable URL/avatar safety in `shared/`, split API error/SSE plumbing into focused modules, and keep feature folders unchanged.

**Tech Stack:** TypeScript 7, Hono 5, Zod 4, React 19, Vite 8, Node 22.23, `node:test` via `tsx` (no new test framework), GitHub Actions, graphify.

**Spec / evidence:** This document is the audit record. Relevant existing contracts: `docs/architecture.md`, `docs/operations.md`, `docs/repository-guide.md`, `.github/instructions/api.instructions.md`.

## Audit findings (resolved by this plan)

| # | Severity | Finding | Fix task |
| --- | --- | --- | --- |
| 1 | High | No server-side rate limiting on paid routes (`/api/chat`, `/api/quiz`, `/api/studio/*`, `/api/voice`); a free Auth0 account can loop expensive calls. Edge firewall is manual and optional. | T2 |
| 2 | Medium | Model routes lack explicit `Cache-Control: no-store` / `X-Content-Type-Options` guarantees; `/api/chat` stream response headers rely on SDK defaults; CORS `Vary: Origin` only set for allowed origins. | T2 |
| 3 | Medium | Request guard only checks `Content-Type`, not `Content-Encoding`; a compressed body could bypass the byte cap on platforms that transparently inflate. | T2 |
| 4 | Medium | Upstream error classification and timeout signal code is duplicated in `chat-stream.ts`, `quiz.ts`, `side-calls.ts`, `flashcards.ts`, `studio-artifact.ts`, `studio-verify.ts` — drift risk and inconsistent timeout statuses. | T3 |
| 5 | Medium | When LangSmith tracing is enabled, `traceRunConfig` sends account `email` and `name` to a third party (pseudonymous metadata only is enough). | T3 |
| 6 | Medium | Assistant markdown renders arbitrary link/image URLs from model output (`javascript:`, `data:`, external beacons); CSP catches some but React anchors/images should reject unsafe schemes first. | T4 |
| 7 | Medium | `PersonaConfig.avatar` and backup `isPersona` accept any string; constrain to raster data URLs, known `pixel:` ids, or `/assets/personas/*` paths. Client validation already enforces this; server/import guards did not. | T4 |
| 8 | Low | Chat/quiz/studio requests send the persona's base64 `avatar` (up to ~200 KB) on every turn even though the server never uses it. | T4 |
| 9 | Low | `/api/voice` has no streaming idle timeout or max-audio byte cap; upstream stall can occupy a function until maxDuration. | T2 |
| 10 | Low | `ArtifactFrame` accepts `allow="autoplay"` for static artifacts and iframe has no `referrerpolicy`; tighten least privilege. | T4 |
| 11 | Low | `npm audit` reports 3 low findings via `@streamdown/mermaid@1.0.6` → `mermaid@11.17.2` → vulnerable `katex@0.16.47`. Latest `@streamdown/mermaid@2.0.0` uses `mermaid@^12.2.0`. | T5 |
| 12 | Process | No automated unit tests or CI; regressions rely on manual checks. | T6 |
| 13 | Process | `graphify-out/` is stale (built from `387fb285`) and docs describe tests/rate-limiting inaccurately. | T7 |
| 14 | Organization | Server route boilerplate duplicated 4×; API error/SSE/tracing code duplicated; `src/lib/api.ts` mixes errors, JSON, SSE, validation. | T2, T3, T6 |

**Residual risks (documented, not “fixed” by code):** Auth0 SPA refresh tokens in `localStorage` (XSS blast radius; mitigated by CSP), in-memory limiter is per instance/cold-start (edge WAF/Cloud Armor still recommended for hard guarantees), and sandboxed generated HTML is contained by opaque-origin iframe + strict frame CSP rather than perfect static filtering.

## Global constraints

- No new runtime dependencies; Node >= 22.12 already required by `@streamdown/mermaid@2.0.0`.
- Never log or return message text, attachments, souls, memories, emails, tokens, or provider messages; keep safe Hinglish error copy.
- Do not weaken CSP or iframe sandboxing.
- Preserve existing response shapes (`ApiErrorBody`, chat UI stream, studio SSE) and all existing tests/smoke scripts.
- README budget is 26,000 bytes; trim before adding. Run `npm run check:readme`.
- Plan/verification commands: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run check:readme`, plus existing headless Chromium checks where UI changes.

## Review Focus

- An attacker with a valid token sends a compressed JSON body (`Content-Encoding: gzip`) or huge body; request must be rejected before body buffering.
- A free account hammers `/api/chat` or `/api/voice`; after the per-window quota the next call returns 429 with `Retry-After` and does not touch the provider.
- An authenticated origin-less curl request still works for smoke scripts with a valid bearer token (guard must not block non-browser callers).
- Model markdown returns `[click](javascript:alert(1))`, `![x](data:image/svg+xml,...)`, or protocol-relative links; rendered DOM must not create unsafe href/src.
- Backup JSON contains a persona avatar of `javascript:` or `data:image/svg+xml`; import rejects it before writing IndexedDB.
- With `LANGSMITH_TRACING=true`, run metadata contains no email/name/raw subject.
- `/api/chat` stream and studio SSE responses carry `no-store`/`nosniff`; SSE heartbeats still flush.
- Voice upstream stalls mid-stream; abort + idle watchdog ends the response and cleans listeners/timers.

---

### Task 1: Baseline & plan document (complete)

**Files:** Create `docs/plans/2026-12-25-security-audit-hardening.md`; record baseline commands and findings.

- [x] **Step 1:** Static audit of routes, auth, guards, CSP, headers, storage, iframes, markdown, tracing, dependencies, docs, graphify.
- [x] **Step 2:** Write this plan with exact files, interfaces, tests and verification.
- [x] **Step 3:** Confirm baseline: existing typecheck/lint/build/readme checks pass before edits.

### Task 2: Server boundary hardening (guard, headers, rate limits, voice watchdog, route kit)

**Files:**
- Create `server/http/rate-limit.ts`
- Create `server/http/route-kit.ts`
- Create `server/http/sse.ts`
- Modify `server/http/guard.ts`, `server/http/errors.ts`, `server/app.ts`
- Modify `server/routes/chat.ts`, `server/routes/quiz.ts`, `server/routes/studio.ts`, `server/routes/voice.ts`
- Modify `shared/limits.ts` (voice stream limits)

**Interfaces:**
- `type RateLimitBucket = 'chat' | 'quiz' | 'studio' | 'flashcards' | 'voice'`
- `RATE_LIMIT_POLICIES: Record<RateLimitBucket, { limit: number; windowMs: number }>` (as-built defaults: chat 24/min, quiz 10/min, studio 12/min, flashcards 12/min, voice 30/min)
- `consumeRateLimit(bucket: RateLimitBucket, owner: string, now?: number): RateLimitResult` (`allowed`, `limit`, `remaining`, `resetSeconds`, `retryAfterSeconds`) using bounded `Map` (5,000 keys) with expired-entry pruning; `resetRateLimits()` and `rateLimitStoreSize()` exported for tests.
- `rateLimitHeaders(result): Record<string,string>` → `RateLimit-Limit`, `RateLimit-Remaining`, `RateLimit-Reset` (seconds) and `Retry-After` when denied.
- `parseProtectedJson<T>(c: Context, schema: { safeParse(input: unknown): SafeParseResult<T> }, options: { maxBytes: number; rateLimit?: RateLimitBucket }): Promise<{ ok: true; user: AuthUser; data: T } | { ok: false; response: Response }>` — order: `guardModelRequest` → `requireUser` → `consumeRateLimit` → `readJsonBody` → schema parse (throws `ApiError('BAD_REQUEST')`).
- `sseResponse<Event>(requestSignal, toErrorEvent, run)` moved to `server/http/sse.ts`; headers include `Cache-Control: no-store, no-transform`, `X-Content-Type-Options: nosniff`, heartbeat 10 s; cleanup removes request abort listener on cancel and finish.

- [x] **Step 1:** Add rate limiter tests first (`server/__tests__/rate-limit.test.ts`): normal consume, window expiry with injected clock, quota 429 + retryAfter, key isolation, bounded map pruning.
- [x] **Step 2:** Implement `server/http/rate-limit.ts`; verify tests fail then pass.
- [x] **Step 3:** Extend `guardModelRequest` to reject non-empty `Content-Encoding` (except `identity`) with existing 415 JSON shape; add tests for JSON + charset, wrong content type, cross-origin, same-origin, allowlisted origin, no-Origin curl, `Sec-Fetch-Site: cross-site`, and gzip rejection.
- [x] **Step 4:** Add `parseProtectedJson` in `server/http/route-kit.ts`; on rate-limit denial return 429 JSON `{ error: { code: 'RATE_LIMITED', message } }` with `Retry-After` + rate-limit headers; on allowed set rate-limit headers on Hono context. Add tests using a tiny Hono app with a fake bearer path/mocked auth? (test guard/rate-limit ordering via 401/415/429 cases without provider).
- [x] **Step 5:** Update all protected routes (`chat`, `quiz`, `studio/*`, `voice`) to use `parseProtectedJson` and remove duplicate guard/auth/body/schema boilerplate. Preserve route log lines.
- [x] **Step 6:** Extract SSE helper to `server/http/sse.ts`; fix listener cleanup on `cancel()`; use `no-store, no-transform` + `nosniff`; keep SSE event/heartbeat behavior.
- [x] **Step 7:** Harden `server/app.ts`: always `Vary: Origin`; CORS expose `Retry-After`, `RateLimit-*`; baseline `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cache-Control: no-store` on API; `Access-Control-Allow-Origin` only for allowed origins. Add security/cache headers to `toErrorResponse` and `toNotFoundResponse` as well.
- [x] **Step 8:** Voice route: add `LIMITS.voice.streamIdleTimeoutMs = 30_000`, `LIMITS.voice.maxAudioBytes = 8_000_000`; `redirect: 'error'`; restart idle timer per chunk; abort + error stream on stall/overflow; clear timer/listeners on finish/cancel/error.
- [x] **Step 9:** Wrap chat UI stream response with explicit `Cache-Control: no-store` and `X-Content-Type-Options: nosniff` headers (keep stream body semantics).
- [x] **Step 10:** Verify with `npm run typecheck` and `npm test`.

### Task 3: Consolidate upstream errors/timeouts, protect tracing PII, tighten auth input

**Files:**
- Create `server/ai/upstream.ts`
- Modify `server/ai/chat-stream.ts`, `server/ai/flashcards.ts`, `server/ai/studio-artifact.ts`, `server/ai/studio-verify.ts`, `server/ai/side-calls.ts`, `server/routes/quiz.ts`
- Modify `server/tracing.ts`
- Modify `server/auth.ts`

**Interfaces:**
- `upstreamErrorCode(error: unknown): ApiErrorCode` (429/rate-limit → `RATE_LIMITED`; 408/504/timeout/abort → `UPSTREAM_TIMEOUT`; else `UPSTREAM_ERROR`)
- `errorName(error): string`, `upstreamErrorDetail(error): string` (status/code only, never message), `createTimeoutSignal(parent, timeoutMs): { signal; timedOut(); cleanup() }`
- `traceRunConfig(trace)`: metadata uses `userIdHash = sha256(sub).slice(0, 16)` only; never email/name/raw sub.
- `readBearerToken` rejects tokens longer than 4096 chars.

- [x] **Step 1:** Write tests for `upstreamErrorCode` classification and `traceRunConfig` PII absence (`server/__tests__/upstream.test.ts`, `server/__tests__/tracing.test.ts`).
- [x] **Step 2:** Implement `server/ai/upstream.ts`; replace local duplicated helpers in all six files; keep `quiz.ts` export compatibility if imported elsewhere.
- [x] **Step 3:** Update tracing hash logic + docs note; ensure tests pass.
- [x] **Step 4:** Add bearer token length cap in `server/auth.ts`; `npm run typecheck`.

### Task 4: Frontend URL/avatar/iframe hardening + smaller API payloads

**Files:**
- Create `shared/safe-url.ts`, `shared/avatar.ts`
- Modify `shared/schemas.ts`, `src/lib/db.ts` (`isPersona`)
- Modify `src/features/chat/Markdown.tsx` (link/image guards, explicit Mermaid strict config)
- Modify `src/features/studio/ArtifactFrame.tsx` (`referrerPolicy="no-referrer"`, `allow` only for games)
- Modify `src/features/chat/build-request.ts`, `src/features/studio/context.ts`, `src/features/quiz/QuizLauncherImpl.tsx` (strip avatar from wire persona; shared helper if needed)

**Interfaces:**
- `safeMarkdownHref(href?: string): string | null` — allows `http:`, `https:`, `mailto:`, same-origin relative paths (`/`, `#`), rejects protocol-relative, empty, control chars, `javascript:`, `data:`, `vbscript:`, etc.
- `safeMarkdownImageSrc(src?: string): string | null` — allows `https:`, root-relative paths, `data:image/(png|jpeg|webp|gif);base64,...`; rejects SVG data URLs and unsafe schemes.
- `isAllowedAvatarValue(avatar: string): boolean` — accepts `pixel:<id>`, `/assets/personas/<safe path>` (no `..`/queries), or raster `data:image/(png|jpeg|webp|gif);base64,...` within decoded `LIMITS.persona.avatarBytes`.
- `toWirePersona(persona: PersonaConfig): PersonaConfig` — same object without `avatar`.

- [x] **Step 1:** Write tests for safe URLs and avatar guards (`shared/__tests__/safe-url.test.ts`, `shared/__tests__/avatar.test.ts`).
- [x] **Step 2:** Implement `shared/safe-url.ts` and guard markdown links/images; unsafe links render plain text, unsafe images render nothing; add `securityLevel: 'strict'`/`startOnLoad: false` Mermaid config. Keep citations/local anchors working.
- [x] **Step 3:** Implement `shared/avatar.ts`; apply in `PersonaConfigSchema` (`avatar` refine) and `isPersona` backup import guard.
- [x] **Step 4:** Strip `avatar` from chat/studio/quiz request personas using `toWirePersona`; add tests/typecheck.
- [x] **Step 5:** Tweak `ArtifactFrame` iframe attributes (referrer policy, autoplay only for games, keep sandbox/CSP unchanged).
- [x] **Step 6:** Verify `npm run typecheck`, `npm test`, `npm run build`.

### Task 5: Dependency security update

**Files:** `package.json`, `package-lock.json`

- [x] **Step 1:** Update `@streamdown/mermaid` from `^1.0.6` to `^2.0.0` (brings `mermaid@^12.2.0` with fixed `katex`), run `npm install`.
- [x] **Step 2:** Run `npm audit --omit=dev` and full `npm audit` — target 0 vulnerabilities. If a transitive finding remains, add the narrowest safe override and document it.
- [x] **Step 3:** Verify typecheck/build; smoke-render a markdown message containing a Mermaid fence + KaTeX math in headless Chromium (no console/CSP errors).

### Task 6: Frontend module organization + test/CI harness

**Files:**
- Create `src/lib/api-error.ts`, `src/lib/sse.ts`
- Modify `src/lib/api.ts` (re-export error helpers, import SSE helpers; keep public API stable)
- Create `.github/workflows/ci.yml`
- Modify `package.json` (`"test": "node --import tsx --test server/__tests__/*.test.ts shared/__tests__/*.test.ts"`)
- Update `.github/instructions/api.instructions.md`, `.github/copilot-instructions.md`, `docs/repository-guide.md` (testing policy now includes unit tests/CI)

- [x] **Step 1:** Split `ApiError`/`parseApiError`/`toApiError`/`isAborted`/`errorMessage` into `src/lib/api-error.ts`; re-export from `src/lib/api.ts` so existing imports stay unchanged.
- [x] **Step 2:** Split SSE stall/frame/stream helpers into `src/lib/sse.ts`; keep `streamStudio`/`streamFlashcards` exports in `src/lib/api.ts`.
- [x] **Step 3:** Add `npm test` using Node's runner via tsx (no new package); verify all unit tests run.
- [x] **Step 4:** Add GitHub Actions CI (Node 22, `npm ci` → `npm run typecheck` → `npm run lint` → `npm test` → `npm run build` → `npm run check:readme`; read-only permissions, concurrency cancel, no secrets, no deploy). **Follow-up status (2026-12-25):** the workflow file was initially preserved only on the local `preserve/ci-workflow` branch (never pushed because the GitHub token lacks the `workflow` scope). The follow-up plan `docs/plans/2026-12-25-auth-onboarding-ci-e2e.md` restored it in local CI commit `34f6f66` on branch `ci/e2e-workflow` with Playwright Chromium E2E; pushing that workflow commit remains blocked until the token gains `workflow` (`gh auth refresh -h github.com -s workflow`). App/docs/E2E changes are on `origin/main` at `b14ea36` and deployed to production.
- [x] **Step 5:** Update repo instruction/docs testing policy to match reality (no “do not add tests” contradiction).

### Task 7: Docs, verification, graphify, commit/deploy

**Files:** `docs/architecture.md`, `docs/operations.md`, `docs/repository-guide.md`, `README.md` (only if within 26,000-byte budget), `graphify-out/*` (local ignored outputs).

- [x] **Step 1:** Update architecture/operations docs: rate-limit module + policies + best-effort per-instance caveat, security headers, request guard content-encoding, route-kit pipeline, SSE/voice streaming guards, no PII in tracing metadata, avatar/markdown URL guards, split lib modules, test/CI commands, new files.
- [x] **Step 2:** Run full verification: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run check:readme`; run existing headless Chromium interaction smoke on landing/chat/studio markdown where affected; confirm zero console errors and no regressions.
- [x] **Step 3:** Update graphify: resolve interpreter from `/home/gautamvhavle/.local/bin/graphify` shebang, run incremental `graphify update .` (or full rebuild if required), verify `GRAPH_REPORT.md` freshness commit matches `git rev-parse HEAD`, `graph.html`, `graph.json` refreshed; inspect health output for dangling/collapsed edges. (graphify-out is ignored via `.git/info/exclude`, so it stays local.)
- [x] **Step 4:** Review `git diff`, commit on `main` with explicit repo identity, push `origin/main`, deploy production via Vercel CLI, verify production health/home/assets and security headers (`CSP`, new API headers if reachable).

## Verification summary checklist

- [x] `npm run typecheck`
- [x] `npm run lint`
- [x] `npm test`
- [x] `npm run build`
- [x] `npm run check:readme`
- [x] `npm run test:e2e` (added in the 2026-12-25 follow-up plan: Playwright browser flow with deterministic Auth0/API mocks)
- [x] `npm audit` (prod + full) zero high/critical; lows resolved
- [x] Headless Chromium smoke (landing, markdown link/image safety, Mermaid, chat SSE unchanged)
- [x] Production curl checks (health, root, voice asset, security headers, no secrets in bundle)
- [x] Graphify report freshness/commit updated
