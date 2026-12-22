# Self-learning: NiNi tujhse seekhti hai

> Status: implemented after this plan was reviewed. Five phases below; every
> phase ended with `npm run typecheck && npm run lint` (plus `npm run build`
> and `npm run check:readme` when docs or client code changed). Tests stay
> deferred by repo rule; verification uses the manual smoke scripts and the
> checks listed at the end.

**Goal:** let NiNi occasionally ask the learner one tiny, low-friction question
about how they like to learn, remember the answer as a transparent note scoped
to **this chat**, **this folder (subject)** or **everywhere**, and use only the
relevant notes in later chats. The learner can read, edit, pin, add, pause or
wipe everything in Settings. It is marketed on the landing page as
**Self-learning**.

**Out of scope:** cloud sync, cross-device notes, quiz/studio side questions
(chat only for v1), automatic transcription of voice notes, any new sensitive
profiling, or turning this into a second memory system that runs on every turn.

## Why this feature

NiNi already learns facts about the learner through the soul profile, long-term
memories (up to 60 facts, extracted every 4th turn and after feedback) and
thread compaction. Those notes are global by design: a note about how a learner
likes Physics diagrams is carried into every chat, including English essays.
That wastes context and still misses the most useful signal: how this learner
wants to be taught in this subject right now.

Self-learning adds a small, explicit, scoped layer:

- NiNi asks only occasionally, when there is a useful question to ask.
- One tap answers it, with the insight already written, so answering costs no
  extra AI call.
- Notes live in their own Dexie table, scoped by chat, folder or everywhere,
  and are fully editable.
- Only a small ranked slice is sent with a request, inside its own budget.

## Brainstorm and decisions

| Question | Options considered | Decision and why |
| --- | --- | --- |
| What is a self-learning note? | (A) Add `scope` to `MemoryItem`; (B) separate `LearnNote` table; (C) reuse folder briefs only | **B.** Memories already power global extraction, eviction and the memory board; mixing scoped teaching preferences into them would complicate every existing memory path and blur what the learner expects in Settings. Folder briefs are learner-authored study context, not answers to NiNi's questions, and they only have folder scope. A separate table keeps both systems simple. |
| Scope names | (A) global / folder / thread; (B) global / subject / thread; (C) global / notebook path / thread | **A.** In this app a folder is the subject container (a learner makes `Physics`, `Organic Chemistry` or `JEE`), and a thread is the chat. Adding a separate subject taxonomy would fragment notes and need its own management UI. The UI labels folders as folders, and the landing copy explains "chat, folder (subject) or everywhere". |
| How often does NiNi ask? | (A) every turn; (B) on the existing memory cadence; (C) client eligibility + server veto | **C.** Every turn is annoying and bloats calls. Reusing the memory cadence would double-prompt next to memory ops. The client requests a probe only after the 2nd user turn, with a 4-turn gap, a 15 to 20 minute app-wide cooldown, feedback stamps as an immediate signal and at most 4 probes per chat. The server model can still return `null` when the moment is emotional, a greeting, or already covered. |
| How is the answer captured? | (A) one-tap options with the insight pre-written; (B) free-text answer followed by an extraction call; (C) both always | **A.** One tap is fast, safe and costs no second call. The probe side-call writes 2 to 4 options, each with the durable insight text. Free text would need another model call, validation and a worse phone keyboard moment; a manual add form in Settings covers users who want to type their own note. |
| Where do notes go in the prompt? | (A) append to `<learner_soul>` memories; (B) separate `<self_learning>` block; (C) prepend to the user message each turn | **B.** A separate tagged block after `<folder_brief>` and before `<thread_memory>` is stable per thread/folder, easy to trim independently, and does not change the memory list contract. Per-turn injection would break prefix caching. |
| How do we avoid choking context? | (A) send all notes; (B) rank and budget every turn; (C) send only when the query matches | **B.** Every request loads global + current folder + current thread notes, dedupes by text (most specific wins), ranks by pin, scope specificity, query overlap and recency, caps per scope and fits a small `selfLearnTokens` budget (120 to 260 tokens depending on level). Empty or disabled means no block at all. The token budget is added to the system budget and trimmed early when over. |
| How does the learner stay in control? | (A) only in chat undo; (B) Settings section with full editing; (C) hidden eviction | **B.** New Settings section **Self-learning** (in the "Tera intro aur yaadein" group) with a master switch, pause note, scope filter, sticky-note board, inline edit, pin, delete, manual global note, wipe-all with confirm, and backup export/import. Chat's saved confirmation also has an undo link and a link to the section. |
| What gets through the safety filter? | Reuse memory deny-list only for adds vs every write | **Every write** (probe insights server-side and manual notes client-side) goes through `isDeniedMemoryText` from `shared/memory-safety.ts`; scope is limited to learning preferences and study context. Learning preferences only, never personal or sensitive facts. |
| Should answering a probe update memory too? | (A) yes, also write a `MemoryItem`; (B) no, keep the two layers separate | **B.** One answer should create one transparent note in one place. Memories continue from their own cadence. The probe prompt sees existing notes and memories-like soul context is not needed. |
| How is it marketed? | (A) only a README row; (B) landing section + nav + SEO + README | **B.** A new `#self-learning` landing section with an interactive demo slip (tap an option, see the note saved and scoped), nav and footer links, meta/JSON-LD feature text, README feature row and docs. |

## User experience

### In chat

1. After a completed reply, if the client says the moment is eligible and the
   model returns a probe, a small sticky-note card slaps in below the latest
   reply, before the suggestion rail:
   - eyebrow: `NiNi ek chhota sawaal poochhti hai`
   - one short Hinglish question (for example, "Physics ke sawaalon mein tujhe
     kaise samajhna sabse aasan lagta hai?")
   - 2 to 4 paper-tab options ("Pehle diagram dikhao", "Seedha formula, phir
     steps", "Roz ke example se shuru karo")
   - one line saying where the answer will be remembered: "Ye Physics folder
     mein yaad rahegi" or "Sirf is chat mein yaad rahegi" or "Har jagah yaad
     rahegi"
   - a quiet "Abhi nahi" dismiss button.
2. Tapping an option saves the insight note immediately (Dexie, deduped,
   capped), shows a saved state ("Yaad rakh liya: ..."), a **Bhool ja** undo,
   and a link to Settings > Self-learning. The card fades after a few seconds.
3. The probe never blocks the reply, never appears on emotional or interrupted
   replies, and never repeats in the same chat without a gap.

### In Settings > Self-learning (`/settings/learnings`)

- Master switch: "NiNi tujhse seekhe" (default on). Turning it off stops probes
  and stops sending notes; existing notes stay visible and editable.
- Calm paused slip when off.
- Sticky-note board of notes:
  - scope filter tabs: Sab / Har jagah / Folder / Chat
  - each note shows its scope label (for example "Physics folder" or the chat
    title), kind, source ("NiNi ne poochha" / "Tune likha"), pin state and text
  - inline edit (140 char cap), pin, delete (each 44 px)
  - "Naya note" adds a global note with a kind picker
  - "Sab self-learning uda de" with a confirm dialog
- Empty state explains that NiNi will ask a small question sometimes in chat.

### In the prompt

When notes exist and self-learning is on, the server adds:

```
<self_learning>
The learner told NiNi directly how they like to learn. Follow these when they fit; the latest message, safety rules and tone rules always win.
- (everywhere · preference) Formula yaad karne se pehle ek real-life example chahiye
- (this folder · preference) Physics mein pehle diagram ya picture, phir steps
- (this chat · preference) Is chapter mein numerical steps ek-ek line mein chahiye
</self_learning>
```

Every note line is sanitised, angle brackets stripped, length capped. The block
is trimmed before history if a request goes over budget.

## Phase 1: foundations, storage and settings switch

Outcome: the data model exists, notes can be stored and backed up, and the
feature can be toggled.

### Tasks

1. `shared/limits.ts`: add `LIMITS.learn = { text: 140, maxItems: 60, maxPayload: 10, maxThread: 3, maxFolder: 3, maxGlobal: 2, maxProbesPerThread: 4, questionChars: 120, optionLabelChars: 60, optionInsightChars: 140, optionCount: { min: 2, max: 4 }, folderProbeCooldownTurns: 4, globalCooldownMs: 20 * 60 * 1000 }`.
2. `shared/tiers.ts`: add `selfLearnTokens` to every level (`chhota: 120`, `medium: 160`, `bada: 200`, `xl: 220`, `baahubali: 260`).
3. `shared/types.ts`:
   - `LearnScope = 'global' | 'folder' | 'thread'`
   - `LearnSource = 'probe' | 'user'`
   - `LearnNote { id; text; kind: MemoryKind; scope: LearnScope; scopeId?: string; source: LearnSource; pinned; createdAt; updatedAt; lastUsedAt? }`
   - `SelfLearnNote = { text; kind: MemoryKind; scope: LearnScope }`
   - `SelfLearnPayload = { notes: SelfLearnNote[] }`
   - `LearnProbeOption = { id: string; label: string; insight: string }`
   - `LearnProbe = { question: string; options: LearnProbeOption[]; scope: LearnScope; kind: MemoryKind }`
   - `NiniDataParts.learnProbe: LearnProbe` (transient)
   - `ChatRequestBody`: `selfLearn?: SelfLearnPayload`, `wantLearnProbe?: boolean`, `learnFolderName?: string`
4. `src/lib/db.ts`:
   - Dexie `version(6).stores({ learnNotes: 'id, scope, scopeId, kind, pinned, lastUsedAt, updatedAt' })`
   - `learnNotes!: Table<LearnNote, string>`
   - `Thread` gains optional `learnProbeTurn?: number`, `learnProbeCount?: number`
   - `isThread` accepts optional finite numbers for both
   - backup: add `learnNotes` to `ExportTableName`, `NiniExportTables`, export transaction, import guards/transaction, receipt counts and `wipeAll`, with an `isLearnNote` guard. Older backups without the table still import as empty.
5. `src/lib/repos/threads.ts`: copy `learnProbeTurn` / `learnProbeCount` in `createThread`.
6. `src/lib/repos/learnings.ts` (new):
   - `listLearnNotes`, `useLearnNotes`, `addLearnNote`, `updateLearnNote`, `removeLearnNote`, `deleteAllLearnNotes`, `touchLearnNotes`
   - dedupe by normalised text within the same scope + scopeId; skip denied text via `isDeniedMemoryText`
   - cap at `LIMITS.learn.maxItems`; when full evict the unpinned note with the oldest `lastUsedAt ?? updatedAt`
   - `deleteLearnNotesForScopes(scopes)` helper used by thread purge and folder deletion
7. Cleanup cascade: `threads.ts` thread purge removes thread-scoped notes; `notebooks.ts` folder delete removes folder-scoped notes.
8. `src/stores/settings.ts`: add `selfLearnEnabled: boolean` default `true`, `sanitizeSettings` coercion, `toData`, bump persist version to `6`.
9. Settings data copy and receipt: add `learnNotes` label, backup include line, khatra description mention.

### Verification

- `npm run typecheck && npm run lint`
- Manual: add a note in IndexedDB via the repo smoke snippet, export backup contains `learnNotes`, import merges it, wipe clears it.

## Phase 2: context selection, prompt block and budget

Outcome: selected scoped notes reach NiNi through a small stable prompt block and never bloat a request.

### Tasks

1. `shared/schemas.ts`:
   - `SelfLearnNoteSchema` and `SelfLearnPayloadSchema` (max 10 notes, each text capped at `LIMITS.learn.text`).
   - `ChatRequestSchema` adds `selfLearn: SelfLearnPayloadSchema.optional()`, `wantLearnProbe: z.boolean().optional()`, `learnFolderName: z.string().max(LIMITS.learn.questionChars).optional()`.
2. `src/features/learnings/select.ts` (new):
   - `selectSelfLearnPayload({ query, threadId, notebookId, budget })`
   - load notes for `global`, `folder:<notebookId>` and `thread:<threadId>`
   - drop notes when `selfLearnEnabled` is false
   - dedupe by normalised text, keeping the most specific scope (`thread` > `folder` > `global`)
   - rank within caps by pinned, query keyword overlap (reuse `memoryKeywords` / `keywordOverlap` from `features/memory/select.ts`), recency and scope specificity
   - fit the rendered cost of `- (scope · kind) text` into the tier `selfLearnTokens` budget; cap each scope (`thread` 3, `folder` 3, `global` 2) and total payload 10
   - touch `lastUsedAt` on selected notes (fire and forget, never throwing)
   - return `undefined` when nothing qualifies
3. `server/ai/prompts/soul.ts`: add `buildSelfLearnBlock(notes, folderName?)`:
   - sanitise every note, cap length, skip empty
   - labels: `everywhere`, `this folder`, `this chat`; optional folder name in the header line only (sanitised, capped)
   - skip the block when the list is empty
4. `server/ai/prompts/system.ts`: accept `selfLearn?: SelfLearnPayload` and `learnFolderName?: string`; place the block after `<folder_brief>` and before `<thread_memory>`; add `<self_learning>` to the untrusted override line in `<tone_and_safety>`.
5. `server/ai/context.ts`:
   - `assembleMessages` passes `input.selfLearn` and `input.learnFolderName` into `buildSystemPrompt`
   - `systemBudget` includes `budgets.selfLearnTokens`
   - `BudgetPlan` records whether the block exists; add `trimSelfLearnBlock(systemText)` (drop last note line, then whole block)
   - trim order becomes: folder brief block -> self-learning block -> older images -> oldest history -> study chunks -> unpinned memories -> thread-memory concepts. Update comment and docs.
6. `src/features/chat/build-request.ts`:
   - call `selectSelfLearnPayload` with latest user text, thread id, notebook id and tier `selfLearnTokens` budget
   - attach `selfLearn` when non-empty; attach `learnFolderName` when the thread is in a folder
   - compute `wantLearnProbe` through the new trigger module (Phase 3) and include it.
7. `docs/ai-engineering.md`: layers table gains L2c, budget table gains `self learning` column, trim order updated, §6.6 describes the feature.

### Verification

- `npm run typecheck && npm run lint`
- Manual smoke: build a request via `tsx` with sample notes across scopes and assert token budget, ordering, empty omission and disabled omission.
- Server smoke: `assembleMessages` renders the block in the right order; `fitToBudget` drops it first when over.

## Phase 3: occasional probe side-call and chat UI

Outcome: NiNi occasionally asks a scoped question after a reply, one tap saves
the insight, and nothing runs on every turn.

### Tasks

1. `server/ai/models.ts`: add `ModelPurpose` `'learn-probe'` with `{ model: FLASH_MODEL, effort: 'none', temperature: 0.75, maxOutputTokens: 600, timeoutMs: 8_000 }`.
2. `server/ai/prompts/side-calls.ts`: add `buildLearnProbePrompt`:
   - inputs: persona name, learner text, reply text, recent history, thread memory summary, folder name (optional), existing learn notes (sanitised, capped), recent feedback stamps
   - system rules: one friendly question about how the learner likes to learn (format, pace, examples, exam focus, things to avoid), 2 to 4 short options with short labels and third-person durable insights, kind from `MemoryKind`, scope `thread` / `folder` / `global` (folder only when a folder name is present, global only for cross-subject style), return `null` for emotional or too-thin moments or when existing notes already cover it, never ask about sensitive or personal data
   - output shape block for `jsonMode`, no em or en dashes
   - add new tags to `DATA_RULE`
3. `server/ai/side-calls.ts`:
   - `SideCallArgs` adds `learnNotes`, `learnFolderName`, `wantLearnProbe`, `recentFeedback`
   - `SideCallResults` adds `learnProbe?: LearnProbe`
   - `LearnProbeDraftSchema` tolerant draft schema and `normaliseLearnProbe` (sanitise, cap, drop denied insights via `isDeniedMemoryText`, need 2 to 4 options, map `folder` to `thread` when no folder, default kind `preference`, strip em dashes)
   - `runLearnProbeTask` runs only when `wantLearnProbe` is true; returns undefined on any failure or null probe
   - `runSideCalls` runs it in parallel with the others.
4. `server/ai/chat-stream.ts`:
   - collect recent feedback stamps from `input.messages` metadata (last 3 non-marker assistant turns)
   - pass `learnNotes: input.selfLearn?.notes`, `learnFolderName: input.learnFolderName`, `wantLearnProbe: input.wantLearnProbe === true`, `recentFeedback` into `runSideCalls`
   - write `results.learnProbe` as transient `data-learnProbe` before `finish`.
5. `src/features/learnings/trigger.ts` (new):
   - `shouldWantLearnProbe({ enabled, userTurns, messages, thread, folderId })`
   - eligible after at least 2 user turns; never when disabled
   - per-thread pacing via `thread.learnProbeTurn` / `thread.learnProbeCount`: max 4 probes per thread, at least 1 turn since the last probe, normal gap at least 4 turns
   - first probe in a thread at turn 3 or later (deterministic pseudo-random chance 45% after the gap; feedback-stamped previous reply forces true when gap >= 1)
   - app-wide scoped localStorage cooldown: `nini:learn-probe-cooldown` timestamp, 20 minutes
   - exported pure helpers for tests/smoke (`learnProbeChance(threadId, turn)`, `readCooldown`, `markProbeShown`)
6. `src/features/chat/ChatView.tsx`:
   - state: `learnProbe`, `learnProbeSaved`, `learnProbePending`
   - `onData` case `'data-learnProbe'`: if feature still on, set probe, mark probe shown on thread and cooldown, clear any previous saved state
   - clear probe state on send/retry/regenerate/rewind/thread change
   - `handleLearnPick(option)`: build `LearnNote` with scopeId from thread/folder, save through repo, store saved state and auto-clear after about 5 s
   - `handleLearnUndo(noteId)`: remove note, clear saved state
   - pass `learnProbeSlot` to `MessageList`
7. `src/features/chat/MessageList.tsx`: new optional `learnProbeSlot?: ReactNode`, rendered in its own `MessageScrollerItem` (`messageId="learn-probe-slot"`) before `suggestionsSlot`.
8. `src/features/chat/LearnProbeCard.tsx` (new):
   - sticky-note card: tape, NiNi sparkle tile, eyebrow, question, scope line before answering, option paper tabs, dismiss, saved confirmation with undo and Settings link
   - 44 px targets, keyboard reachable, `role="group"` with label, polite status announcement once, motion `presets.slap`/stagger, reduced motion fades only, all text from `copy.learn`.
9. `src/copy/index.ts`: `learn` copy block.
10. `docs/ai-engineering.md`: §6.6 probe cadence and prompt, §9 model table row, §10.4 prompt description.

### Verification

- `npm run typecheck && npm run lint && npm run build`
- Trigger smoke script (in `/tmp`): edge cases for turns, feedback, cooldown, caps.
- Live side-call probe (in `/tmp` with `.env.local`): run `buildLearnProbePrompt` through `createChatModel` and verify valid JSON parse and normalisation; run twice with a thin/emotional case expecting `null`.

## Phase 4: Settings management, kitchen sink and copy deck

Outcome: learners can see, edit, pin, add, delete, pause and wipe their
self-learning notes, and the components are previewable in the kitchen sink.

### Tasks

1. `src/features/learnings/LearnBoard.tsx` (new, presentational):
   - sticky-note board with scope filter tabs (`Sab`, `Har jagah`, `Folder`, `Chat`)
   - note cards with scope label, kind label, source label, pin/edit/delete buttons, inline edit with 140 char counter and validation
   - "Naya note" dashed paper form (global note, kind picker via `ChoiceGroup`)
   - empty desk note and paused slip
   - wipe confirm dialog
   - focus management copied from the memory board patterns
2. `src/features/learnings/LearnManager.tsx` (new, persistence):
   - `useLearnNotes`, `useNotebooks`, `useThreads` for scope labels
   - add/update/pin/delete/wipe handlers with toasts, `useSavedFlash`, `haptic('tap')`
   - passes notes plus scope labels to `LearnBoard`
3. `src/features/settings/sections/Learnings.tsx` (new):
   - PageSection 1: switch `selfLearnEnabled` with helper line and paused slip
   - PageSection 2: `LearnManager`
4. `src/features/settings/SettingsHub.tsx`, `SettingsRoute.tsx`:
   - add `'learnings'` to ids, icon (`SparklesIcon` or `LightbulbIcon`), intro group after `memory`
   - hub live subtitle using `useLearnNotes` and `selfLearnEnabled` (`{count} self-learning notes`, paused, empty)
   - route component map and section title
5. `src/copy/index.ts`: `settings.sections.learnings`, `settings.hub.summaries.learnings*`, `settings.learnings.*` manager copy, `settings.helpers.selfLearnEnabled`, data labels.
6. `src/features/dev/KitchenSink.tsx`: add previews for `LearnProbeCard` (default, saved, long Hinglish) and `LearnBoard` (sample notes across scopes, empty, paused) near the memory samples; add `copy.kitchen` labels.
7. `docs/copy-deck.md`: new Memory-adjacent section for Self-learning and settings.
8. `docs/design-system.md`: settings screen spec new section, chat spec probe line, component inventory rows for `LearnProbeCard` / `LearnBoard`.

### Verification

- `npm run typecheck && npm run lint && npm run build`
- Manual check in `/dev/kitchen-sink` at 360 px and 1440 px, light and dark theme; settings CRUD works and persists after reload.

## Phase 5: landing marketing, docs, verification and ship

Outcome: the feature is promoted on the landing page, all docs and README
match, and the change is verified and pushed.

### Tasks

1. `src/features/landing/SelfLearnSection.tsx` (new):
   - `#self-learning` section using `ld-*` landing tokens and `SectionHead` / `Reveal`
   - left: story and three truthful points (occasional one-tap ask, scoped to chat / folder / everywhere, editable and pauseable in Settings)
   - right: interactive demo sticky note with a question, 3 options and a saved state showing the scope chip, plus a mini scope stack; reset button; keyboard accessible, reduced motion static, responsive down to 320 px
2. `src/features/landing/LandingRoute.tsx`: add `#self-learning` to nav links and footer explore links, mount `SelfLearnSection` after `TeachersSection` (before `AudienceSection`).
3. `src/copy/index.ts`: `landing.nav.selfLearn`, `landing.selfLearn.*`, `landing.footer.explore.selfLearn`, plus landing FAQ answer if added.
4. `index.html`: meta description, keywords, OG/Twitter descriptions, JSON-LD `featureList` and a self-learning FAQ entry if the FAQ gains one.
5. `README.md`: feature row for **Self-learning**, landing page row mention, memory/soul row mention, maybe How it works note. Keep under 300 lines and 26 KB, no em dashes.
6. Docs: `docs/ai-engineering.md`, `docs/architecture.md`, `docs/design-system.md`, `docs/copy-deck.md`, `docs/README-MAINTENANCE.md` only if structure changes, and this plan file. Bump `PROMPT_VERSION`.
7. Final verification:
   - `npm run typecheck && npm run lint && npm run build && npm run check:readme`
   - headless screenshot of landing section at 1440, 768 and 390 px, plus the probe card and settings board if reachable
   - no writes to real user data during smoke tests
   - commit only self-learning files and hunks (the working tree may contain concurrent work), push to `main`.

## Risks and review checklist

- **Context bloat:** hard token budget per tier, per-scope caps, dedupe, trim early. Never inject raw DB notes.
- **Spam:** 20 minute cooldown, 4-turn gap, max 4 per thread, 2-turn floor, server veto returns null.
- **Safety:** probe prompt bans sensitive questions; insights pass `isDeniedMemoryText` on server and client; no personal data fields added.
- **Transparency:** master switch, scope visible before answering, saved confirmation with undo, full Settings editing, backup/wipe integration.
- **Backwards compatibility:** `selfLearn`, `wantLearnProbe` and `learnFolderName` are optional at the API boundary; old backups without `learnNotes` import cleanly; existing memory and soul data untouched.
- **Caching:** the self-learning block is stable per thread/folder notes, placed in the system prefix after the folder brief.
- **Concurrent edits:** read files before editing; do not revert other in-progress work; stage only this feature's files and hunks.
- **Copy rules:** all new copy lives in `src/copy/index.ts` (Hinglish Roman script), no em or en dashes in code, copy, docs or README; every new interactive surface has 44 px targets, focus states and reduced motion behavior.
- **Review result:** all nine checklist items hold in the implementation. The only deliberate simplification is manual notes being global-only (probe answers cover folder and chat scopes); the scope picker can be added later without data changes.
