# KV-Cache Hardening + Context Window Treemap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (or execute inline). Steps use checkbox (`- [x]`) syntax. Every task ends with a checkable verification step.

**Goal:** Make provider prefix/KV caching reliably effective (stable system prefix, per-purpose session affinity, cache-hit telemetry), enforce and surface auto-compaction at 80% context pressure, and let the learner open a polished, accessible treemap of their context window from the Dimaag meter.

**Architecture:** Keep the stateless Hono server and local-first SPA. Move per-turn volatile learner memories/struggles out of the system prompt into the L5 turn context so the system prefix is stable per thread. Add a server-built `ContextSnapshot` (layer token counts, budgets, pressure, compaction state) to assistant metadata. Render it with a pure squarified-treemap layout in a responsive Dialog (desktop) / Drawer (phone) opened from the Dimaag meter.

**Tech Stack:** TypeScript 7, React 19, Tailwind 4, Motion, Base UI Dialog/Drawer, Lucide, node:test via tsx, Vite 8.

**Spec / evidence:** Audit findings from the KV-cache review: volatile L2 soul sits before history, cache usage fields are dropped in `chat-stream.ts`, side-calls reuse the chat session key, and the Dimaag meter is only a HoverCard progress bar.

## Global Constraints

- No new runtime dependencies.
- Use existing theme tokens only (`hl-1..3`, `hl-ink`, `sticky`, `paper`, `card`, `muted`, `primary`, `secondary`, `accent`, `foreground`, `margin`, `rule`, `success`, `warning`); no raw hex colours.
- All text must remain Hinglish plain-first from `src/copy/index.ts`; no em/en dashes.
- Never log message text, memories, soul data or attachments; only numeric token/cache metrics may be logged.
- Keep all existing API shapes; only additive optional metadata (`usage.cacheReadTokens`, `usage.cacheWriteTokens`, `contextSnapshot`).
- Respect reduced motion and 44 px touch targets; dialogs trap focus and close on Escape/overlay; phone uses bottom Drawer, desktop uses Dialog.
- `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`, `npm run check:readme` must pass before commit and push.
- Do not push over unrelated remote changes; rebase/merge first if `git push` is rejected.

## Review Focus

- A thread reloads or sends a second turn: the system prompt bytes up to the persona/profile blocks must stay identical across turns with different selected memories/struggles; only the last user message changes.
- A provider response reports cache fields via LangChain usage metadata or raw DeepSeek usage (`prompt_cache_hit_tokens`): the treemap dialog shows the cache-read percentage without crashing when fields are absent.
- A tier budget is exceeded by memories/history/chunks: `fitToBudget` still trims in documented order, never breaks the stable system prefix more than necessary, and the snapshot reports trimmed/armed state accurately.
- At 80% history pressure with overflow messages, the next request automatically includes `compact`; the dialog shows the armed/compacted state instead of claiming all is well.
- On a 320 px phone or in any of the six themes, the treemap tiles, legend buttons and close button stay readable, 44 px targetable, and never overflow horizontally.
- Empty/new chat with no snapshot still opens the dialog with the tier budget plan instead of blank content.

---

### Task 1: Stable prompt prefix + L5 learner memories

**Files:**
- Modify: `server/ai/prompts/system.ts`
- Modify: `server/ai/prompts/soul.ts`
- Modify: `server/ai/context.ts`
- Modify: `docs/ai-engineering.md` (`§1`, `§2`, `§6.5`, `§10.1` relevant lines)

**Interfaces:**
- `buildCoreRules(): string` becomes static (no interpolated persona name, Hinglish mix or sarcasm).
- `SystemPromptParts = { rules: string; persona: string; soul: string; folderBrief: string; selfLearn: string; threadMemory: string }`.
- `buildSystemPromptParts(input: BuildSystemPromptInput): SystemPromptParts`.
- `buildSystemPrompt(input)` joins non-empty parts with `\n\n`.
- `buildSoulBlock(payload: SoulPayload, personaSarcasm?: number): string` renders profile only (adds effective sarcasm level and Hinglish mix description).
- `buildTurnMemoriesBlock(payload: SoulPayload): string` renders `<learner_memories>` with selected memory lines and `Currently shaky on: ...`.
- `renderTurnContext(intent, chunks, notesInScope, soul)` appends the learner memories block inside `<turn_context>`.
- `ContextLayerTokens` type moved/exported from `shared/context-map.ts`.
- `FitToBudgetResult` adds `layerTokens: ContextLayerTokens`.
- `BudgetPlan` stores a cloned `soul` and compact counts; `fitPlan` trims from `soul.memories`/`soul.struggles` after history/chunks.
- `computeUsage` returns `{ system, memories, history, context, turn, total }`.

- [x] **Step 1:** Update `server/ai/prompts/soul.ts` with profile-only `buildSoulBlock` and `buildTurnMemoriesBlock`; move `HINGLISH_DESCRIPTIONS`/`SARCASTIC_DESCRIPTIONS` and effective sarcasm math here.
- [x] **Step 2:** Make core rules static in `server/ai/prompts/system.ts`; add `buildSystemPromptParts`; reference `<learner_memories>` in the precedence rule.
- [x] **Step 3:** Update `server/ai/context.ts` to render memories in L5, trim memory/struggle arrays in the documented order, and measure per-layer tokens for the snapshot.
- [x] **Step 4:** Write `server/__tests__/context-cache.test.ts` asserting: memories/struggles changes do not change system prompt parts; memory text lands in the last user message; `fitToBudget` returns layer tokens and trims large history.
- [x] **Step 5:** Run `npm test` (new tests pass) and update `docs/ai-engineering.md` layer table/budget notes.

---

### Task 2: Cache-hit telemetry + purpose-scoped session keys

**Files:**
- Create: `shared/session-key.ts`
- Create: `server/ai/usage.ts`
- Create: `server/__tests__/usage.test.ts`
- Create: `shared/__tests__/session-key.test.ts`
- Modify: `server/ai/model.ts`
- Modify: `server/ai/chat-stream.ts`
- Modify: `shared/types.ts` (`TokenUsage`, metadata usage fields)

**Interfaces:**
- `sessionCacheKey(threadId: string, purpose: string): string` → thread id for `chat`, `${threadId}:${purpose}` otherwise.
- `sessionCallOptions(threadId, signal, trace)` uses `sessionCacheKey(threadId, trace?.purpose ?? 'chat')` for `x-opencode-session`.
- `TokenUsage = { inputTokens: number; outputTokens: number; cacheReadTokens?: number; cacheWriteTokens?: number }`.
- `extractUsage(chunk: unknown): TokenUsage | undefined` reads LangChain `usage_metadata` (`input_token_details.cache_read` / `cache_creation`) and OpenAI/DeepSeek `response_metadata.usage` (`prompt_cache_hit_tokens`, `prompt_tokens_details.cached_tokens`).
- Chat `finish` metadata includes `usage` with cache fields and one safe log line `[chat] usage input=… output=… cache_read=…`.

- [x] **Step 1:** Write failing tests for `sessionCacheKey` and `extractUsage` edge cases.
- [x] **Step 2:** Implement `shared/session-key.ts`, `server/ai/usage.ts`, wire into `model.ts` and `chat-stream.ts`.
- [x] **Step 3:** Run `npm test`.

---

### Task 3: Context snapshot + auto-compaction at 80%

**Files:**
- Create: `shared/context-map.ts`
- Create: `shared/__tests__/context-map.test.ts`
- Modify: `shared/types.ts` (`ContextLayerId`, `ContextLayer`, `ContextCompaction`, `ContextSnapshot`, `NiniMetadata.contextSnapshot`)
- Modify: `server/ai/context.ts` (layer tokens)
- Modify: `server/ai/chat-stream.ts` (attach snapshot to finish metadata)
- Modify: `src/features/chat/build-request.ts` (80% auto-compaction trigger)

**Interfaces:**
- `CONTEXT_MAP_VERSION = 1`, `CONTEXT_FIXED_SYSTEM_TOKENS = 1800`, `AUTO_COMPACT_THRESHOLD_PERCENT = 80`.
- `ContextLayerTokens = Record<Exclude<ContextLayerId, 'free'>, number>`.
- `contextInputBudget(tier: TierId): number` = fixed + soul + folder brief + self learn + thread memory + context + history.
- `contextBudgetPlan(tier: TierId): ContextLayer[]` allocations for the empty/no-snapshot treemap.
- `buildContextSnapshot(input: { tier, layerTokens, compactMessages?, compactTokens?, trimmed?, capturedAt? }): ContextSnapshot` with `free` layer, pressure percent, state `ok | armed | compacted`, queue counts.
- `estimateUiMessagesTokens(messages): number` for compact queue tokens.
- `selectCompactionMessages` also compacts when window token usage reaches 80% of history budget and overflow exists.

- [x] **Step 1:** Write failing tests in `shared/__tests__/context-map.test.ts` for budget math, free space, compaction states, over-budget, plan allocations.
- [x] **Step 2:** Implement `shared/context-map.ts` and extend `shared/types.ts`.
- [x] **Step 3:** Wire layer tokens into `fitToBudget`, create snapshot in `chat-stream.ts`, add snapshot to finish metadata.
- [x] **Step 4:** Update `selectCompactionMessages` auto trigger at 80%; keep existing thresholds.
- [x] **Step 5:** Run `npm test`.

---

### Task 4: Treemap layout engine (pure)

**Files:**
- Create: `shared/treemap.ts`
- Create: `shared/__tests__/treemap.test.ts`

**Interfaces:**
- `TreemapInputItem = { id: string; value: number }`.
- `TreemapRect = { id: string; x: number; y: number; width: number; height: number }` in pixels within the provided width/height.
- `squarify(items, width, height): TreemapRect[]` deterministic squarified layout; filters ≤ 0 values; empty input returns `[]`.

- [x] **Step 1:** Write failing tests: empty list, single item fills bounds, area sum equals width×height, no overlaps, deterministic, ignores zero/NaN.
- [x] **Step 2:** Implement and run `npm test`.

---

### Task 5: Dimaag meter becomes a context-map launcher + treemap UI

**Files:**
- Modify: `src/features/chat/context-budget.ts` (`contextBudgetTokens` delegates to shared budget; add `formatTokens`)
- Modify: `src/features/chat/ContextMeter.tsx`
- Modify: `src/features/chat/ContextMeterSlot.tsx`
- Modify: `src/features/chat/ContextMeterChip.tsx` (aria-haspopup/expanded props allowed)
- Create: `src/features/chat/ContextTreemap.tsx`
- Create: `src/features/chat/ContextMapDialog.tsx`
- Create: `src/features/chat/context-map-ui.ts`
- Modify: `src/copy/index.ts` (`chat.context` new map/treemap/compaction/cache copy)
- Modify: `src/features/dev/KitchenSink.tsx` (demo snapshots)

**Interfaces:**
- `ContextMeterProps = { tier, usedTokens, snapshot?: ContextSnapshot, cacheReadTokens?: number, className? }`.
- `ContextMeter` renders the chip button and opens `ContextMapDialog` on click/keyboard.
- `ContextTreemap({ layers, selectedId, onSelect, ariaLabel })` renders responsive tiles with labels only when large enough, 44 px legend buttons for every layer, selection ring, and reduced-motion-aware entrance.
- `ContextMapDialog` uses `useIsMobile()`: desktop Dialog (`sm:max-w-3xl`) and phone Drawer (`swipeDirection="down"`), both with accessible title/description, 44 px close button, scrollable body.
- Sections: header, summary (percent, tokens, band, cache pill), treemap sheet, layer legend grid, selected-layer detail card, auto-compaction status card, cache/management notes. When no snapshot exists, render `contextBudgetPlan(tier)` as a "budget plan" treemap.

- [x] **Step 1:** Add copy keys and formatting helpers.
- [x] **Step 2:** Build `context-map-ui.ts` (tones, labels metadata) and `ContextTreemap.tsx`.
- [x] **Step 3:** Build `ContextMapDialog.tsx` responsive shell and body sections.
- [x] **Step 4:** Rewrite `ContextMeter.tsx` to open the dialog; pass new props through `ContextMeterSlot`; add KitchenSink demo snapshot.
- [x] **Step 5:** Run typecheck/lint and visually verify via dev server screenshot if available.

---

### Task 6: Header wiring + persistence

**Files:**
- Modify: `src/lib/repos/messages.ts` (new `useLastAssistantContext` hook returning usage + cache credits + snapshot)
- Modify: `src/features/chat/ChatRoute.tsx`
- Modify: `src/features/chat/ChatView.tsx` (props pass snapshot/cache to header)

**Interfaces:**
- `useLastAssistantContext(threadId): { inputTokens: number; cacheReadTokens?: number; contextSnapshot?: ContextSnapshot }`.
- ChatRoute passes snapshot/cache to both its route header and `ChatView`.
- Snapshot arrives automatically via assistant message metadata from server finish events and persists with messages.

- [x] **Step 1:** Add hook and replace `useLastAssistantInputTokens` usage.
- [x] **Step 2:** Thread props through ChatRoute → ChatView → ContextMeterSlot.
- [x] **Step 3:** Verify existing live update path still updates meter after persistence.

---

### Task 7: Docs, tests, verification, commit and push

**Files:**
- Modify: `docs/ai-engineering.md` (context architecture, budgets, caching, auto-compaction, telemetry)
- Modify: `docs/architecture.md` (KV cache + snapshot summary)
- Modify: `docs/ai-elements.md` §4.8 and `docs/design-system.md` Dimaag meter row
- Optionally update `README.md` only if under byte budget.

- [x] **Step 1:** Update docs to match implementation.
- [x] **Step 2:** Run `npm run typecheck`.
- [x] **Step 3:** Run `npm run lint`.
- [x] **Step 4:** Run `npm test`.
- [x] **Step 5:** Run `npm run build`.
- [x] **Step 6:** Run `npm run check:readme`.
- [x] **Step 7:** Review diff for accidental changes, commit with descriptive message, and push to current branch.

---

## Plan Review (pass 1, completed)

- **Spec coverage:** KV stable prefix ✓ (Task 1); cache telemetry ✓ (Task 2); side-call session keys ✓ (Task 2); auto compaction at limit ✓ (Task 3); context window treemap UI on click ✓ (Task 5); persisted snapshot ✓ (Task 3/6); docs/tests/commit/push ✓ (Task 7).
- **Type consistency:** `ContextLayerTokens` lives in `shared/context-map.ts`, consumed by `server/ai/context.ts` and `shared/types.ts` snapshot types. `sessionCacheKey` reused by model.ts. `contextBudgetTokens` delegates to shared `contextInputBudget`.
- **Review focus checks:** Each edge case has a test or a UI/manual check listed in Task 4–7 verification.
- **Adjustment found during review:** The first draft only had a client preview snapshot; changed to authoritative server `ContextSnapshot` from `fitToBudget` so tile sizes match real layer token accounting and survive reload. Also added `free` layer and budget-plan fallback for no-snapshot drafts.


## Verification evidence

- `npm run typecheck` passed
- `npm run lint` exited 0 (no new warnings in changed files)
- `npm test` 81/81 passed
- `npm run build` succeeded
- `npm run check:readme` passed (README 25,964 bytes)
- `npx playwright test e2e/context-map.spec.ts` 2/2 passed (desktop Dialog + 390 px Drawer, no horizontal overflow, 44 px legend controls)


## Follow-up: anchored history window + proactive batch compaction (implemented)

**Files:** Create `shared/history-window.ts`, `shared/__tests__/history-window.test.ts`; modify `src/features/chat/build-request.ts`; update `docs/ai-engineering.md`, `docs/architecture.md`.

- [x] Skip messages at/before `threadMemory.upToMessageId` (all uncovered if anchor missing).
- [x] Keep uncovered history append-only below the high-water mark (80% tokens or 80% of `windowMaxMessages` = 32 messages).
- [x] At/above high-water, schedule oldest complete turns (~35% budget and ~35% count, leaving at least the last two messages, safe user-turn cut) as `compact` while keeping them in the request; next turn drops them via the new anchor.
- [x] Preserve legacy overflow fallback when uncovered history cannot fit the window (`windowMaxMessages` or token budget, thresholds max(1500, 15%) / 12 / full-hot window).
- [x] Tests: 9 new `history-window` cases (anchor skip, missing anchor, suffix window, token high-water, count high-water, boundary/last-two safety, anchor progression, already-summarised active, overflow fallback).

**Verification (follow-up):** `npm run typecheck`; `npm run lint` (exit 0); `npm test` 90/90; `npm run build`; `npm run check:readme`; `npx playwright test` 3/3.

## Follow-up 2: UI simplification, bounded scroll and fresh-chat empty state (implemented)

- Fixed cropped/non-scrollable Dialog/Drawer: both are now bounded flex columns (`max-h` + `overflow-hidden`) with a single `data-slot="context-map-scroll"` (`min-h-0 flex-1 overflow-y-auto`) body; verified at desktop 1280×560 and phone 320×560.
- Removed unnecessary information: no provider-input line, output-reserve pill, cache-write line, management wall, compaction card, budget cap lines, or layer-token grid rows. Dialog now shows one summary row (percent/tokens/cache pill), one progress bar, one inline auto-compaction status, the treemap, compact 44 px chip legend and one selected-layer note.
- Removed the misleading no-snapshot `contextBudgetPlan` treemap (it showed full history/notes allocations as if already present in a new chat). Fresh chats now show a calm empty note (`Context abhi khaali hai`); legacy replies without a snapshot show `Naksha agle jawab par`. Removed dead `contextBudgetPlan` helper.
- Renamed `Chat history` → `Chat messages` to make clear the slice is actual conversation turns. Shortened layer notes to one-line management hints; shortened chip labels; treemap labels only when they fit and height reduced for phone.
- Updated KitchenSink demos with `data-demo` hooks (snapshot, empty, low, high), E2E tests for bounded scroll, 320 px drawer and fresh-chat empty state; docs updated (`ai-elements`, `design-system`, `ai-engineering`).

**Verification:** `npm run typecheck`; `npm run lint`; `npm test` 90/90; `npm run build`; `npm run check:readme`; `npx playwright test` (incl. desktop/phone context map).
