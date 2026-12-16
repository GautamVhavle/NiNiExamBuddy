# Studio Generative UI (games, cheat sheets, visualisations) — Fix Plan

> **For the implementing agent:** this plan is self-contained. Do the tasks in order; each ends with a verification step. Do **not** add a test framework (testing is intentionally deferred in this repo, see `.github/copilot-instructions.md`); verification is `npm run typecheck && npm run lint && npm run build`, the smoke script from Task 9, and browser checks under `vercel dev`.

**Goal:** Studio items stop being one fixed template. Every game, cheat sheet and visual is a model-generated, self-contained HTML/CSS/JS artifact with a mechanic and art style chosen for the topic, real drawings (SVG/canvas), automatic error checking + one repair pass, live progress while it is written, and a safe fullscreen / new-tab view.

**Architecture:** The model writes **raw HTML as plain streamed text** (never HTML inside JSON). Metadata travels in `<meta name="nini:*">` tags inside the document. A small JSON "design brief" call picks the mechanic/layout/art style first; the build call streams the HTML; the server runs cheap static checks; the sandboxed frame reports runtime errors and the client triggers one automatic repair call. Everything renders only inside the existing opaque-origin sandbox frame.

**Tech stack:** Hono route on Vercel Functions (Node, `maxDuration: 300`), LangChain `ChatDeepSeek` via OpenCode (`deepseek-v4.1-flash`, `deepseek-v4-pro`), React 19 client, Dexie, existing `public/game-frame.html` sandbox.

**Evidence:** experiment scripts and 11 generated samples are in
`/Users/gautamvhavle/.copilot/session-state/fe065377-8b99-4e76-8830-c199fd2ff4e6/files/studio-experiments/` (`run.mjs`, `round2.mjs`, `probe.mjs`, `results.json`, `samples/*.html`). Open the samples in a browser to see the target quality bar. Note: direct provider calls need the `x-opencode-session` header.

---

## 1. Why it is not good today (gaps, with root cause and evidence)

| # | Gap | Root cause in code | Evidence |
|---|-----|--------------------|----------|
| G1 | **Every game is a multiple-choice quiz.** | `server/ai/prompts/studio.ts` `GAME_RULES` says *"You ONLY provide the game plan content as structured data. Never write HTML, CSS or JavaScript."* `shared/schemas.ts` `GamePlanSchema` only allows `rounds[]` of `options` + `correctIndex`. `server/ai/game-template.ts` renders that into one fixed shell with 6 colour themes. | The model literally cannot produce another mechanic. |
| G2 | **Cheat sheets and visuals look identical every time and have no drawings.** | `CheatSheetDraftSchema` / `VisualDraftSchema` are fixed text-only JSON (sections, points, flow, formulas…). `CheatSheetViewer.tsx` / `VisualSheet.tsx` draw the same React layout. There is no field where an SVG or illustration could go. | Schemas at the end of `shared/schemas.ts`. |
| G3 | **Hidden reasoning eats the whole output budget → empty/invalid output → retries → timeouts ("fails sometimes").** | `server/ai/models.ts` studio purposes use effort `'tiered-light'` → `'low'`. The provider **ignores `reasoning_effort: "low"`** (same reasoning tokens as sending nothing). Cheat sheet and visual have only `maxOutputTokens: 5_000`; game `12_000`. | `probe.mjs`: `low`/`minimal`/no-param all reason (378–488 reasoning tokens on a tiny prompt); `reasoning_effort: "none"` and `thinking: {type:"disabled"}` give 0. `run.mjs` with `low`: **5 of 6 jobs spent all 12,000 tokens on reasoning and produced 0 characters** (`finish_reason: length`, ~150 s each). With `none`: **6 of 6 complete in 50–100 s**, first token in 3–9 s. |
| G4 | **Retry loop multiplies latency.** | `server/routes/studio.ts` `runStructured` does up to 2 attempts × 2 methods (`functionCalling`, `jsonMode`) **sequentially, non-streamed**, each a full regeneration, inside one timeout. Tight zod `max()` caps (e.g. option text ≤ 120, rounds ≥ 5) reject otherwise good drafts and trigger more retries. | Code read. |
| G5 | **The first HTML version failed for a fixable reason.** | Commit `c5f1d5c` asked for the whole game as an `html` **string field inside structured JSON** (≈24k chars that must be JSON-escaped): the classic recipe for broken escaping/truncation, so `0cea3e9` swapped to the template. | `git show c5f1d5c:server/ai/prompts/studio.ts` lines ~84–155. |
| G6 | **No validation of generated code.** | Nothing checks for runtime errors before showing a generated artifact. | With free HTML, 2/10 sample games threw runtime errors (`game-chem-flash`, `game-tenses-flash`, both undefined/NaN inside the render loop). **One repair call fixed chem** (52 s, 0 errors after). |
| G7 | **Long silent wait.** | Client `postJson` in `src/lib/api.ts` is a single blocking POST; the create dialog shows only a spinner for 1–3 minutes. | Code read. |
| G8 | **No fullscreen / new window.** | Only `downloadGameHtml`. Opening generated HTML via `blob:` or `window.open` would run it **on the app origin** (it could read the learner's IndexedDB chats). | `GamePlayer.tsx`, `game-export.ts`. |
| G9 | **Quality issues even when free HTML works.** | Prompt doesn't forbid giving answers away, layout overlap, or leaked self-talk. | Samples: history cards show the years (answer given away); heart game labels the wrong path "Aorta (galat)"; visual's formula box overlaps the traps panel; cheat sheet contains "…? Class 10 me aisa nahi." |
| G10 | **Revision depends on the template.** | `/game/revise` uses `extractGamePlan(previousHtml)` and asks for a new plan JSON. | `server/routes/studio.ts` revise route. |

### What the experiments proved works
- Raw HTML, streamed, reasoning `none`, a **mechanic catalogue** with "plain MCQ is forbidden": every one of 10 games picked a fitting non-quiz mechanic — aim & launch (projectiles), balance/tune (chemical equations), timeline/builder (Mughals, tenses), sort race (fundamental rights, debit/credit), maze/path through heart chambers (circulation).
- Sizes 15–24k chars, 5–8k output tokens, 50–100 s on flash, 60 s on pro (first token 2.8 s). Well inside the 300 s function limit.
- Visual and cheat sheet as HTML produced real drawings (leaf with chloroplasts, sun rays and gas arrows; labelled right triangle; SVG decision flowchart) in distinct aesthetics.
- No external resources or em dashes appeared when the rules asked for it.

---

## 2. Global constraints (apply to every task)

- Generated HTML is **only ever rendered inside the sandboxed frame** (`sandbox="allow-scripts"`, opaque origin, CSP `connect-src 'none'`). Never `blob:`, never `window.open` of generated content, never `dangerouslySetInnerHTML` in the app.
- Studio model calls that **write HTML** (build, revise, repair) send `reasoning_effort: "none"`. The brief call also uses `none`.
- No HTML inside JSON, ever. Build/revise/repair output = one raw HTML document.
- All learner-facing copy is Hinglish (Roman script); technical terms in English. No em dashes (U+2014) or en dashes (U+2013): keep `stripEmDashes` on the final document.
- Keep secrets server-side; keep the `COMMON_SAFETY` rules (roast the concept, never the learner; untrusted tags).
- Code style: TypeScript strict, no semicolons, single quotes, `import type`. UI copy in `src/copy/index.ts`.
- Do not disturb unrelated features; work in a branch/worktree; legacy studio records must keep opening.

## 3. Review focus (failure modes a user will hit — check each one manually)

1. A topic that "doesn't look visual" (civics, grammar, accounts) still gets a non-quiz mechanic and a drawn scene, not a text wall. Only when the learner explicitly says "quiz" may the mechanic be quiz-like.
2. The generated page throws in the first seconds (e.g. undefined array index in `requestAnimationFrame`) → the user sees "Thoda bug tha, theek kar rahi hoon" and gets a working repaired version, not a blank frame.
3. Phone portrait (390×844), touch only: the game is playable (pointer events, ≥ 44 px targets, canvas sized with `devicePixelRatio`), no horizontal scroll; the visual scales its 16:9 artboard to fit.
4. The network drops or the user closes the dialog mid-stream → the request aborts cleanly, no half-saved record, a retry works.
5. Opening an item in a new tab / fullscreen never runs generated code on the app origin and works after a page reload (record loaded from IndexedDB).

---

## 4. Target pipeline

```
client (StudioCreateDialog)
  └─ POST /api/studio/generate  (SSE response)
        1. brief   → small JSON (mechanic, artStyle, levels, facts, title)    ~5–10 s   event: brief
        2. build   → raw HTML streamed                                         ~50–100 s event: progress {chars}
        3. static check + sanitise (server)                                   <50 ms    event: done {artifact} | error
  └─ ArtifactFrame (sandbox) loads html, reports runtime errors for 3 s
        4. if errors → POST /api/studio/repair (SSE) once → replace html     ~40–60 s
  └─ save to Dexie (html + meta), open viewer; Fullscreen / Open in new tab
```

---

## 5. Tasks

### Task 1: Make reasoning controllable and give studio its own call params

**Files:** Modify `server/ai/models.ts`, `server/ai/model.ts`.

**Interfaces — Produces:**
- `ReasoningEffort` gains `'none'`; `PurposeParams.effort` may be `'none'`.
- New purposes: `'studio-brief'`, `'studio-build'`, `'studio-repair'` (they replace `'game' | 'cheatsheet' | 'visual'` for the HTML pipeline).
- `createChatModel` sends `modelKwargs: { reasoning_effort: 'none' }` when effort is `'none'` (keep the existing modelKwargs path; make sure the LangChain `reasoning` option does not override it).

- [ ] Step 1: Add to `PURPOSE_PARAMS`:
  - `studio-brief`: model flash, effort `none`, temperature 0.9, maxOutputTokens 1_200, timeoutMs 30_000
  - `studio-build`: model `'quiz-tier'` (flash for small tiers, pro for bada+; user `fast`/`pro` override still applies), effort `none`, temperature 0.8, maxOutputTokens 14_000, timeoutMs 230_000
  - `studio-repair`: model flash (pro if the user chose pro), effort `none`, temperature 0.3, maxOutputTokens 14_000, timeoutMs 150_000
- [ ] Step 2: In `resolveModelChoice`, the `modelPreference` override (`fast`/`pro`) must **not** change effort for studio purposes (today it forces `'high'` for pro, which turns reasoning back on).
- [ ] Step 3: Verify with a throwaway script (pattern: `probe.mjs`) that a studio-build call reports `completion_tokens_details.reasoning_tokens === 0`.
- [ ] Step 4: Add a `PLAN.md` Follow-ups line: quiz (`quiz` purpose, `tiered-light`, 16k tokens) is very likely affected by the same "low is ignored" issue. Do not change quiz in this plan.

### Task 2: Shared contracts for HTML artifacts

**Files:** Modify `shared/types.ts`, `shared/schemas.ts`, `shared/limits.ts`.

**Interfaces — Produces:**
```ts
export type StudioArtifactKind = 'game' | 'cheatsheet' | 'visual'
export type StudioArtifactMeta = {
  title: string; topic: string; description: string
  mechanic?: string      // games only, from nini:mechanic
  artStyle?: string      // from nini:style
  howToPlay?: string[]   // games, from nini:howto (pipe-separated)
}
export type StudioArtifact = StudioArtifactMeta & { kind: StudioArtifactKind; html: string; repaired?: boolean }
export type StudioDesignBrief = {
  title: string; mechanic: string; artStyle: string; layout: string
  levels: string[]        // 2–4 one-line level goals (games) or section plan (sheet/visual)
  keyFacts: string[]      // 4–10 facts the artifact must get right
  avoid: string[]         // giveaways / misconceptions to avoid showing
}
export type StudioStreamEvent =
  | { type: 'brief'; brief: StudioDesignBrief }
  | { type: 'progress'; chars: number }
  | { type: 'done'; artifact: StudioArtifact }
  | { type: 'error'; code: ApiErrorCode }
```
- `StudioRequestSchema` = current `StudioBaseRequestSchema` + `kind` + optional `mode` (visual) + optional `recentStyles: string[]` (max 6, each ≤ 60) + optional `recentMechanics: string[]` (max 6).
- `StudioReviseRequestSchema` = base + `kind` + `previousHtml` (≤ `LIMITS.studioHtmlMaxChars`) + `title`.
- `StudioRepairRequestSchema` = base + `kind` + `html` + `errors: string[]` (max 8, each ≤ 300).
- `StudioDesignBriefSchema` (zod) with **loose caps** (strings ≤ 200, arrays as above): reject only structurally broken briefs.
- `LIMITS.studioHtmlMaxChars = 60_000`, `LIMITS.studioHtmlMinChars = 2_000`.

- [ ] Step 1: Add the types/schemas; keep the old `GamePlan`/`CheatSheetDraft`/`VisualDraft` types exported until Task 8 removes their last users.
- [ ] Step 2: `npm run typecheck` passes.

### Task 3: Prompts rewrite

**Files:** Rewrite `server/ai/prompts/studio.ts` (keep `renderTranscript`, `renderStudyMaterial`, `describeDevice`, `COMMON_SAFETY`, persona/soul blocks).

**Interfaces — Produces:** `buildBriefPrompt(input & { kind })`, `buildGameHtmlPrompt(input & { brief? })`, `buildCheatSheetHtmlPrompt(input & { brief? })`, `buildVisualHtmlPrompt(input & { brief?, mode })`, `buildReviseHtmlPrompt(input & { previousHtml })`, `buildRepairPrompt({ kind, html, errors })`. All return `{ system, user }`.

The rules below are the decisions; phrase them tightly. Start from the system prompts in `studio-experiments/run.mjs` (they produced the samples) and add the fixes for G9.

**Brief prompt (small JSON):**
- Pick the best mechanic from the catalogue below, or invent a better one. **Plain multiple-choice is forbidden unless the learner explicitly asks for a quiz.**
- Pick one art style from a menu (games: flat vector, neon arcade, paper cut-out, chalkboard, pixel, claymation-look, comic ink; cheat sheets: handwritten notebook, sticky-note wall, Swiss minimal, neon highlighter, blueprint; visuals: risograph, editorial magazine, blueprint, isometric, notebook sketch, museum infographic). Avoid anything in `recentStyles` / `recentMechanics` so consecutive items look different.
- List `keyFacts` the artifact must get right (formulas with units, dates, definitions) and `avoid` (giveaways and misconceptions).

**Game mechanic catalogue (in brief + build prompts):** simulation/sandbox with sliders; aim & launch on canvas; build/assemble by dragging pieces into slots; sort/classify race with falling items; timeline/ordering cards; match pairs / memory flip; maze/path choosing branches; balance/tune coefficients until equal; spot & tap regions on an SVG diagram; runner/tower where correct actions keep you alive.

**Game build rules (raw HTML):**
- Output only `<!doctype html>` … `</html>`. No markdown fences, no prose.
- `<head>`: `meta charset`, viewport, and `nini:title`, `nini:description`, `nini:mechanic`, `nini:style`, `nini:howto` (3–5 steps joined with ` | `).
- One `<style>`, one classic `<script>` at the end of body, IIFE, `'use strict'`. No external URLs, `fetch`, XHR, WebSocket, `import`, workers, `localStorage`/`indexedDB`/cookies, `alert/prompt/confirm`, `eval`/`new Function`.
- Draw with canvas 2D or inline SVG; `requestAnimationFrame` for motion; juicy feedback (particles, easing, shake); respect `prefers-reduced-motion`.
- Pointer events (mouse + touch), targets ≥ 44 px, canvas sized to its container × `devicePixelRatio`, works from 360 px to 1600 px wide, no horizontal scroll.
- Flow: how-to-play overlay → 3 levels of rising difficulty → win screen that recaps the concept in 3–5 lines and offers "Phir se khelo".
- **Never show the answer on the play surface** (no years on timeline cards, no "(galat)"/"(sahi)" labels, no colour that marks the right choice before the player acts).
- **Defensive code:** guard every array index and division, clamp numbers, never let NaN reach canvas APIs, keep an explicit bounds-checked current-level index.
- Final self-check before `</html>`: every button has a handler, every element referenced in JS exists in the HTML, facts match `keyFacts`.
- No meta-commentary in visible text (no "Class 10 me aisa nahi", no notes to self).
- Hinglish copy, persona voice for coach lines (persona block), under 22,000 characters.

**Cheat sheet build rules:** printable revision chits; CSS grid of colour-coded cards by type (definition, formula, steps, trap, mnemonic, example); **at least one inline SVG sketch or flowchart**; boxed formulas, highlighter marks; `@media print` fits A4; responsive down to 360 px; no scripts needed; under 20,000 chars.

**Visual build rules:** one 16:9 poster; **centrepiece is an original labelled SVG illustration/diagram** plus 2–4 smaller SVG icons; fixed 1600×900 artboard scaled to fit with a tiny script (`transform: scale`); CSS grid areas for the layout and **no absolutely positioned text outside the SVG** (prevents the overlap seen in the sample); a text budget per area; `nini` mode = playful, `professional` mode = zero jokes/emojis; optional subtle SVG animation respecting reduced motion; under 18,000 chars.

**Revise rules:** receive `<previous_html>` (untrusted; escape any closing tag) + change request; return the full updated document; keep what works; apply every requested change.

**Repair rules:** receive html + browser error list; return the full corrected document; keep design and mechanic; fix root causes; add guards.

- [ ] Step 1: Implement the builders; every untrusted value still goes through `sanitiseUntrusted` and stays inside its tag.
- [ ] Step 2: `npm run typecheck`.

### Task 4: Server artifact pipeline + SSE routes

**Files:** Create `server/ai/studio-artifact.ts`; rewrite `server/routes/studio.ts`; delete `server/ai/game-template.ts` in Task 8.

**Interfaces — Consumes:** Task 1 purposes, Task 2 schemas, Task 3 builders. **Produces:**
- `streamStudioArtifact(input, emit: (e: StudioStreamEvent) => void, signal): Promise<void>`
- `checkArtifactHtml(html: string, kind): { ok: true; html: string; meta: StudioArtifactMeta } | { ok: false; reason: string; repairable: boolean }`
- Routes (all `text/event-stream`, one JSON event per `data:` line, heartbeat comment every 10 s): `POST /api/studio/generate`, `POST /api/studio/revise`, `POST /api/studio/repair`. Remove `/game`, `/game/revise`, `/cheatsheet`, `/visual` once the client switches (same deploy).

- [ ] Step 1: **Brief:** `model.withStructuredOutput(StudioDesignBriefSchema, { method: 'jsonMode' })`, one attempt; if it fails or times out (30 s), continue without a brief (the build prompt then says "choose the mechanic yourself").
- [ ] Step 2: **Build:** `model.stream(messages, sessionCallOptions(...))`; accumulate text; emit `progress` at most every 500 ms. Abort if no new token for 45 s (idle watchdog) or total > `timeoutMs`.
- [ ] Step 3: **Static check** (`checkArtifactHtml`):
  - strip a leading ```` ```html ```` fence / trailing fence and any text before `<!doctype`; require `</html>` (if `finish_reason === 'length'` or it is missing → not repairable, emit `UPSTREAM_ERROR`).
  - length between `studioHtmlMinChars` and `studioHtmlMaxChars`.
  - reject `https?://` in `src`/`href`/`url(`, `fetch(`, `XMLHttpRequest`, `WebSocket`, `importScripts`, `<iframe`, `<object`, `<embed`, `<base`, `<meta http-equiv`, `<form action`, `localStorage`, `indexedDB`, `document.cookie`, `eval(`, `new Function` → repairable.
  - compile each inline `<script>` body with `new vm.Script(code)` (`node:vm`, compile only, never run) to catch syntax errors → repairable.
  - read `nini:*` meta into `StudioArtifactMeta` (fallbacks: `<title>`, request topic); run `stripEmDashes` over the document.
- [ ] Step 4: If the static check fails with a repairable reason, run one server-side repair (Task 3 repair prompt) before emitting `done`; otherwise emit `error`.
- [ ] Step 5: Keep `guardModelRequest`, body size limits, safe error codes; log only `kind tier model mechanic style ms chars repaired stage` (never content).
- [ ] Step 6: Verify with `curl -N` against `vercel dev` that events stream (brief → progress… → done) and that closing the connection aborts the upstream call.

### Task 5: Artifact frame — error reporting, fullscreen, new tab

**Files:** Rename/extend `public/game-frame.html` → `public/artifact-frame.html` (keep `game-frame.html` for one release); update the CSP header path in `vercel.json`; extend `src/features/studio/GameFrame.tsx` → `ArtifactFrame.tsx`; add `src/features/studio/StudioOpenRoute.tsx` + a top-level route in `src/app/router.tsx`.

**Interfaces — Produces:** `<ArtifactFrame html title kind onRuntimeErrors?(errors: string[]) />`; route `/studio/:kind/:id` (top-level, outside `ShellLayout`).

- [ ] Step 1: In the frame, before `document.write`, inject a tiny reporter `<script>` right after `<head>`: `window.onerror` + `unhandledrejection` → `parent.postMessage({ type: 'nini-artifact-error', message, line })` (dedupe, max 8). After load, post `nini-artifact-healthy` at 3 s if there were no errors.
- [ ] Step 2: `ArtifactFrame` collects errors for the first 3 s and calls `onRuntimeErrors` once.
- [ ] Step 3: Fullscreen button in each viewer: `containerRef.current.requestFullscreen()` (fallback: a CSS fixed inset-0 overlay when the API is missing, e.g. iOS Safari).
- [ ] Step 4: "Naye tab mein khol" opens `/studio/<kind>/<id>` with `window.open(url, '_blank', 'noopener')`. That route loads the record from Dexie (same origin) and renders `ArtifactFrame` full viewport. **Generated HTML still runs only inside the sandboxed iframe.**
- [ ] Step 5: Cheat sheet print: add `allow-modals` to the sandbox **only for kind `cheatsheet`** so an in-page "Print" works; CSP keeps `connect-src 'none'`.
- [ ] Step 6: Verify in the browser: an artifact that tries `fetch('https://example.com')` is blocked; `localStorage` access throws inside the frame; the new tab works after reload.

### Task 6: Client streaming + auto-repair UX

**Files:** `src/lib/api.ts`, `src/features/studio/StudioCreateDialog.tsx`, `src/features/studio/context.ts`, `src/copy/index.ts`.

**Interfaces — Produces:** `streamStudio(path, body, onEvent, signal): Promise<StudioArtifact>` (fetch + `ReadableStream` SSE parser; throws `ApiError` on an `error` event or network failure).

- [ ] Step 1: Implement `streamStudio`; reuse the existing error-code → copy mapping.
- [ ] Step 2: The create dialog shows stages (new copy keys): "Idea soch rahi hoon…" → on `brief`: "{mechanic} bana rahi hoon, {artStyle} style mein" → on `progress`: a progress bar from `chars / expectedChars` (games 18k, sheet 16k, visual 14k, capped at 95%) → "Check kar rahi hoon…". A Cancel button aborts.
- [ ] Step 3: Send `recentStyles` / `recentMechanics` from the last 6 records of that kind (read from Dexie) so consecutive items differ.
- [ ] Step 4: After `done`, open the viewer immediately; if `ArtifactFrame` reports runtime errors, call `/api/studio/repair` once, show "Thoda bug tha, theek kar rahi hoon", swap the html, mark `repaired: true`. Never more than one automatic repair; after that show "Phir se banao" and the errors in a collapsible.
- [ ] Step 5: Save to Dexie only after the first successful load (healthy or repaired); never save half-streamed html.

### Task 7: Storage + viewers

**Files:** `src/lib/db.ts` (Dexie version 4), `src/lib/repos/studio.ts`, `src/features/studio/CheatSheetViewer.tsx`, `VisualViewer.tsx`, `VisualSheet.tsx`, `GamePlayer.tsx`, `StudioLibraryPages.tsx`, `game-export.ts`.

- [ ] Step 1: Dexie v4 upgrade: `CheatSheetRecord` and `VisualRecord` gain optional `html` + `meta: StudioArtifactMeta`; existing `data` stays for legacy items. `GameRecord` gains optional `meta`. Backup import/export accepts both shapes.
- [ ] Step 2: Viewers: if `record.html` → render `ArtifactFrame`; else keep the current React layout (legacy). Library cards use `meta.title`, `meta.mechanic`, `meta.artStyle` chips.
- [ ] Step 3: Download `.html` for all three kinds (generalise `downloadGameHtml`).
- [ ] Step 4: Game revise uses `/api/studio/revise` with `previousHtml` (works for old template games too).

### Task 8: Remove the template path

**Files:** delete `server/ai/game-template.ts`; remove `GamePlanSchema`, `CheatSheetDraftSchema`, `VisualDraftSchema`, `shapeGame/shapeCheatSheet/shapeVisual` and the old routes; remove the `game`/`cheatsheet`/`visual` purposes if unused.

- [ ] Step 1: `rg "GamePlan|CheatSheetDraft|VisualDraft|renderGameHtml|extractGamePlan"` returns only legacy viewer types.
- [ ] Step 2: `npm run typecheck && npm run lint && npm run build`.

### Task 9: Smoke script + docs

**Files:** create `scripts/smoke-studio.ts` (manual script like `scripts/smoke-chat.ts`, **not** a test suite); update `docs/ai-engineering.md` (studio section: pipeline, reasoning `none`, budgets), `docs/design-system.md` (studio viewers, fullscreen/new tab), `PLAN.md` Follow-ups (quiz reasoning note).

- [ ] Step 1: The smoke script takes `--kind` and a list of prompts, calls the local `/api/studio/generate`, and prints per prompt: ms, chars, mechanic, style, static-check result. Default prompt set (covers the Review Focus): projectile motion (desktop), chemical equation balancing (phone), Mughal emperors timeline, fundamental rights, golden rules of accounting (phone), English tenses, heart circulation (tablet), photosynthesis visual (nini + professional), trigonometry cheat sheet, "quiz bana de on cell organelles" (the only one allowed to be quiz-like).
- [ ] Step 2: Run it under `vercel dev`; open each result in the app and check: no runtime errors (or repaired), mechanic fits the topic, no giveaway labels, no overlap in visuals, phone layout OK.
- [ ] Step 3: Deploy to a Preview and repeat 3 prompts on a real phone.

---

## 6. Done criteria

- 10/10 smoke prompts produce a complete artifact; ≥ 8/10 load with zero runtime errors before repair, 10/10 after one repair.
- None of the 9 non-quiz prompts produces a multiple-choice quiz; at least 5 different mechanics across the set.
- Median game time ≤ 100 s on flash with visible progress from second ~5; no studio request hits `UPSTREAM_TIMEOUT` in the smoke run.
- Every visual and cheat sheet contains at least one inline SVG drawing.
- Fullscreen and new-tab open work; generated code never runs outside the sandboxed iframe.
- Legacy studio items created before this change still open.
