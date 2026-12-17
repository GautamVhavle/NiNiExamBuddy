# Flashcards tool: colorful flip cards from chat

**Goal:** add a fourth studio tool, **Flashcards**, that builds a 4 to 12 card deck from the learner's prompt and the current chat context and opens it in the same full-screen window as games, cheat sheets and visualisations. Cards look like thick, colorful paper cards: question on the front, answer on the back, with a smooth, clean flip. The learner can study card by card, mark what they remember, shuffle and come back to the deck later from `/flashcards`.

**Out of scope:** spaced repetition scheduling across days, image cards, sharing/importing decks, changes to the three HTML artifact kinds.

## Design choices

- **Structured data, not generated HTML.** The model streams a JSON deck validated by zod (`FlashcardDeckDataSchema`), and React renders the cards. Compared to an HTML artifact this is far fewer output tokens, gives one consistent, theme-aware, responsive design, a reliable 3D flip, real keyboard and screen-reader support, and makes study state (known / again, shuffle) possible. The HTML pipeline stays untouched for games, cheat sheets and visualisations.
- **Same creation window.** `StudioCreateDialog` gains `kind: 'flashcard'`: prompt box, chat context banner, model picker (`auto / fast / pro`) and the device badge, exactly like the other tools. Submitting calls a new SSE route `POST /api/studio/flashcards`.
- **Same window to study.** `FlashcardViewer` renders in `StudioViewerHost` as a full-screen `Dialog` with the rough-copy header, fullscreen toggle and "Naye tab mein khol" (`/studio/flashcard/:id`), like the other studio viewers.
- **Local-first.** Decks live in a new Dexie table `flashcards` (schema v5), sit in studio folders with kind `flashcard`, and are included in backup export, import and wipe.
- **All learner-facing strings in `copy.studio.flashcards` / `copy.studio.flashcardViewer` / `copy.studio.create`**, Hinglish Roman script, no em or en dashes.

## Phase 1: data, generation and the window

Outcome: a learner can create a flashcard deck from chat or from `/flashcards`, it is saved locally, and opens in a working viewer that flips between question and answer.

### Task 1.1: contracts and limits
- `shared/limits.ts`: `flashcardCount { min: 4, max: 12, default: 8 }`, `flashcardQuestionChars: 240`, `flashcardAnswerChars: 600`, `flashcardHintChars: 180`, `flashcardTagChars: 24`, `flashcardTitleChars: 60`.
- `shared/types.ts`: `FlashcardCard { question; answer; hint?; tag? }`, `FlashcardDeckData { title; topic; description; cards }`, `FlashcardStreamEvent = progress { chars } | done { deck } | error { code }`. Keep `StudioArtifactKind` as the three HTML kinds.
- `shared/schemas.ts`: `FlashcardCardSchema`, `FlashcardDeckDataSchema` (4 to 12 cards, trimmed caps), `FlashcardRequestSchema = StudioBaseRequestSchema`.

### Task 1.2: server generation
- `server/ai/models.ts`: purpose `flashcards` (`model: 'quiz-tier'`, `effort: 'none'`, temperature 0.75, `maxOutputTokens: 8000`, `timeoutMs: 150000`); honor the dialog's `fast / pro` model pick without re-enabling reasoning effort.
- `server/ai/prompts/flashcards.ts`: `buildFlashcardPrompt(input)` with persona and soul blocks, Hinglish card rules, recall-first questions, one idea per card, optional hint and tag, source priority transcript → study material → topic, safety rules and a strict JSON-only output shape. Untrusted fields are sanitised and confined to tags like the quiz and studio prompts.
- `server/ai/flashcards.ts`: `streamFlashcardDeck(input, emit, signal, user)`. Streams raw model text through a guard (parent abort, total timeout, 45 s idle watchdog), emits `progress` characters throttled to 500 ms, parses and validates the final JSON (strips code fences, normalises em/en dashes), retries once on invalid output, maps provider errors to `RATE_LIMITED / UPSTREAM_TIMEOUT / UPSTREAM_ERROR`, emits `done { deck }`, logs safe metadata only.
- `server/routes/studio.ts`: make `sseResponse` generic over the event type and add `POST /api/studio/flashcards` guarded like the other studio routes (`guardModelRequest`, `requireUser`, `readJsonBody`, zod parse).

### Task 1.3: client data and API
- `src/lib/db.ts`: `StudioKind` and `STUDIO_KINDS` include `'flashcard'`; `FlashcardDeckRecord` (id, folderId, title, topic, description, cards, prompt, personaId, model, device, sourceThreadId, createdAt, updatedAt); `flashcards` table in Dexie `version(5)`; backup export, import guard, counts and wipe include `flashcards`.
- `src/lib/repos/studio.ts`: folder deletion routes `'flashcard'` to `db.flashcards`; add `saveFlashcardDeck`, `getFlashcardDeck`, `listFlashcardDecks`, `useFlashcardDecksState`, `useFlashcardDecks`, `updateFlashcardDeck`, `deleteFlashcardDeck`.
- `src/lib/api.ts`: `streamFlashcards(path, body, onEvent, signal): Promise<FlashcardDeckData>` with a shared SSE reader and an event guard.

### Task 1.4: dialog, library, nav and viewer wiring
- `src/features/studio/context.ts`: `recentStudioTraits('flashcard')` returns no traits.
- `src/features/studio/StudioCreateDialog.tsx`: flashcard icon, tile, title, description, placeholder, note, submit label, expected chars (3500); flashcard submit calls `streamFlashcards('/api/studio/flashcards', base, …)`, saves the record, opens the viewer.
- `src/stores/studio-viewer.ts`: `openFlashcard`, `updateFlashcard`, active target kind `'flashcard'`.
- `src/features/studio/FlashcardViewer.tsx` (Phase 1 functional version): full-screen `Dialog`, header with close, title and topic, `StudioViewerActions kind="flashcard"`, card button that flips front/back, previous / next buttons, counter, answer rendered with `Markdown` for math and lists.
- `src/features/studio/StudioViewerHost.tsx`, `StudioOpenRoute.tsx` (`/studio/flashcard/:id` loads the deck, standalone viewer; library path `/flashcards`), `StudioViewerActions` kind type.
- `src/features/studio/StudioLibraryPages.tsx`: `FlashcardDeckCard` and `FlashcardsRoute` with `StudioExplorer kind="flashcard"`, create dialog, move and delete; `CardShell` kind type widened.
- `src/app/router.tsx`: `flashcards` route under the shell, lazy `FlashcardsRoute`.
- `src/features/chat/ToolsMenu.tsx`, `Composer.tsx`, `ChatView.tsx`: "Flashcards banao" row opens the dialog with `kind: 'flashcard'` and the current chat context.
- `src/features/shell/AppSidebar.tsx`, `CommandSearch.tsx`: Flashcards link under Studio, command palette entry.
- `src/copy/index.ts`: `nav.flashcards`, `composer.tools.flashcard*`, `studio.create.*` flashcard entries, `studio.flashcards` library page copy, `studio.flashcardViewer` core strings.
- Verify: typecheck, lint, build; create flow mocked SSE opens the viewer; saved deck appears in `/flashcards`; backup export includes `flashcards`.

## Phase 2: the deck experience (look, flip, feel)

Outcome: the cards look like thick, colorful physical cards and the flip and navigation feel smooth and considered on phones and desktops.

### Task 2.1: card visual design
- `flashcards` palette of four accent tones reused in a cycle (`hl-1` yellow, `hl-2` pink, `hl-3` green, `sticky`), each with an ink that stays readable in all six themes (`text-hl-ink` on highlighters, `text-foreground` on sticky).
- Front face: accent fill, 3 px ink border, thick hard shadow (`6px 6px 0 var(--ink-shadow)`), rounded 22 px, top row with the "Sawaal" pill and `03 / 08` counter, big question text, bottom row with the card tag and the flip hint. Back face: `bg-paper`, accent strip at the top, "Jawaab" pill, Markdown answer, optional hint note, flip-back hint.
- Deck stack: two offset layers behind the current card (colours from the next two tones, slight rotate and translate) so the deck reads as a thick pile; a dot row above the footer shows per-card state (unseen, current, known, again).
- The viewer background gets a subtle paper desk pattern and tiny doodles in theme tokens; nothing hard-coded so Raat 2 Baje and Diwali Dhamaka stay consistent.

### Task 2.2: flip and navigation motion
- True 3D flip: `perspective` wrapper, inner `transform-style: preserve-3d`, front and back faces with `backface-visibility: hidden`, back pre-rotated `rotateY(180deg)`; Motion animates `rotateY` to 180 with a smooth spring (about 460 to 560 ms) and a short ease on the way out. Tapping the card, the primary flip button or the flip key all toggle it.
- Reduced motion (OS or Settings): no 3D rotation, no slide; front and back cross-fade with `presets.fadeSwap` and the flip is instant.
- Step transitions: `AnimatePresence mode="popLayout" custom={direction}`; next card enters from `+28 px` and exits to `-20 px` on `spring.gentle`, back direction mirrored; the card stack, header and footer never remount. Switching cards always resets to the front face.
- Micro-interactions: `whileTap` press on the card (scale 0.985), `haptic('tap')` on flip and step, selected state springs on the "Yaad hai" / "Dobara" buttons.
- Inactive face is `aria-hidden` and `inert` so keyboard and screen readers only reach the visible side.

### Task 2.3: keyboard, focus and a11y
- Keys on the viewer: Space / Enter flips (unless a button is focused), ArrowLeft / ArrowRight step, `S` shuffles, `R` resets. Esc closes through the Dialog.
- Visible focus rings on the card and all controls, targets at least 44 px, inputs none; live region announces "Card 3 / 8" and question on step change; card button has a clear accessible name; header keeps the dialog title and description.
- No horizontal overflow from 320 px to 1440 px; internal face scroll when an answer is long; landscape phone keeps card, flip button and marks reachable.

## Phase 3: study loop, library polish, docs and QA

Outcome: a complete mini study session with a satisfying finish, polished library cards, docs and green QA across themes and devices.

### Task 3.1: study loop
- Footer controls: pencil progress bar, `Yaad hai` and `Dobara` mark buttons, "Ulta karo" (shuffle) and "Phir se" (reset). Marking advances to the next card and records the card as known or again.
- Completion screen after the last card: celebrating NiNi, "Deck khatam!", summary "X yaad, Y dobara", confetti in theme colours (skipped under reduced motion) and actions: "Dobara karo ({n})" when any cards were marked again (re-queues only those), "Poora deck phir se" and "Band kar".
- Hints: the hint note only appears on the back; `tag` chips show on both faces.

### Task 3.2: library card and kitchen sink
- `FlashcardDeckCard` in the library: colorful stacked-card preview (first question as a tiny line), card count badge, topic, folder and updated date, menu with open, move and delete.
- Kitchen sink: a `KS_FLASHCARD` deck rendered through the preview and a compact interactive sample of the viewer (or preview + open), verified in a light and a dark theme at 360 px and 1440 px.

### Task 3.3: docs
- `docs/design-system.md`: "Flashcards viewer" under Studio viewers (card anatomy, tones, flip motion, study loop, reduced motion) and the sidebar studio list mention.
- `docs/copy-deck.md`: Flashcards library, creation dialog and viewer lines.
- `README.md`: feature row for Flashcards; run `npm run check:readme`.

### Task 3.4: QA
- `npm run typecheck && npm run lint && npm run build`, `npm run check:readme`.
- Against a production build (`vite preview`): mock `/api/studio/flashcards` SSE (or use a real local key when available) and verify creation dialog → save → viewer; flip by tap, button and keyboard; next / prev; known / again and completion (including the "Dobara karo" re-queue); shuffle; reset; reduced motion; 320x568, 390x844, 844x390, 1440x900; Rough Copy, Raat 2 Baje, Diwali Dhamaka; `/flashcards` library create/open/move/delete; `/studio/flashcard/:id` standalone; backup export contains `flashcards`; no console errors, no overflow, no target below 44 px.
- Commit each phase separately with Conventional Commits and the Co-authored-by trailer; push to `main` after each phase passes.

## Copy starting points (Hinglish, Roman script)

- Tools menu: `Flashcards banao` / `Is chat ke concept se flip cards`.
- Dialog: title `Flashcards banao`, description `Colorful flip cards: ek taraf sawaal, doosri taraf jawaab.`, placeholder `Jaise: Thermodynamics ke 8 flashcards banao: laws, formulas aur common traps…`, note `Flip cards banenge aur Flashcards library mein save honge.`, submit `Flashcards banao`, saved `Flashcards ban gaye aur save ho gaye`.
- Library: eyebrow `Flip karke yaad karo`, title `Flashcards`, description `Thick, colorful cards: sawaal ek taraf, jawaab doosri taraf. Flip karo, khud ko test karo.`, action `Naye flashcards`, empty title `Abhi koi flashcard deck nahi`, empty description `Chat ke tools se ya yahan se pehla deck banao. Sawaal ek taraf, jawaab doosri taraf.`, empty CTA `Pehla deck banao`, open `Khol`, count badge `{n} cards`.
- Viewer: front kicker `Sawaal`, back kicker `Jawaab`, flip hint `Tap karke jawaab dekh`, flip back hint `Wapas sawaal dekhne ke liye tap kar`, show answer `Jawaab dekh`, show question `Sawaal dekh`, prev `Pichla`, next `Agla`, shuffle `Ulta karo`, reset `Phir se`, known `Yaad hai`, again `Dobara`, counter `{current} / {total}`, complete title `Deck khatam!`, complete body `{known} yaad, {again} dobara`, re-queue `Dobara karo ({n})`, restart `Poora deck phir se`, close `Band kar`, hint label `Hint`, card aria `Card {current} / {total}: {question}. Tap karke jawab dekh.`
