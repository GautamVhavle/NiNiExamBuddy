# Pehle intro (onboarding) revamp: clear, fun, fully animated

> **For the implementing agent:** this plan is self-contained. Do the phases in order and the tasks inside a phase in order; every task ends with a verification step. Testing stays deferred in this repo: do **not** add a test framework. Verification is `npm run typecheck && npm run lint && npm run build`, `npm run check:readme` when docs change, and the Playwright QA scripts described in §8 (run from `/tmp`, never committed). Read `.github/copilot-instructions.md`, `.github/instructions/frontend.instructions.md`, `docs/design-system.md`, `docs/ai-elements.md` §4.10 and `docs/copy-deck.md` before touching code. Never add em dashes (U+2014) or en dashes (U+2013) anywhere, in code, copy or docs.

**Goal:** turn the 9-step "Pehle intro" at `/welcome` into a focused, full-screen, animated conversation with NiNi that is impossible to misread on any device, roasts the exam system (never the learner), and never asks a finished learner again.

**Done already (commit `9785a3b`):** the "intro randomly asks again" bug. See §2.3. Phase 1 builds on it; do not undo it.

**Out of scope:** the `Soul` data model and its zod schema, the welcome chat reply (`intent: 'welcome'`), memory seeding, and the auth/account-scope work in progress (`src/lib/user-scope.ts`, `src/features/auth/**`). Keep their interfaces untouched.

---

## 1. Current state (read this before changing anything)

| Piece | File | Notes |
| --- | --- | --- |
| Route | `src/features/soul/WelcomeRoute.tsx` | `/welcome`. On done: `saveSoul`, seed memories, create "Pehli mulaqat" thread with a `welcome` user message, set `defaultPersonaId` + `onboarding: 'done'`, navigate to `/c/:id`. On skip: `onboarding: 'skipped'`, navigate `/chat`. Uses `useOnboardingStatus()`. |
| Gate | `src/features/soul/onboarding-gate.ts` | `useOnboardingStatus()` returns `'checking' \| 'pending' \| 'skipped' \| 'done'`; `reconcileOnboarding()` heals the flag from the saved soul. Keep it as the only guard source. |
| Flow UI | `src/features/soul/OnboardingFlow.tsx` (1040 lines) | Props `{ initial?, autoFocusFirst?, onDone, onSkip }`. Renders: header (eyebrow + "Step x / 9"), horizontal strip of sticky-note "echoes", a NiNi `Message` with `RuledSheet` holding `step.niniLine`, then a `Questionnaire` `Card` with title, progress dots, step body, error and footer (Wapas / Baad mein / Aage). |
| Step config | `src/features/soul/onboarding-steps.ts` | `ONBOARDING_STEPS` (9): `name`, `address`, `stage`, `subjects` (scary + strong on one screen), `interests`, `style`, `language` (Hinglish mix + roast slider), `goal` (text + month), `buddy` (persona carousel). Also `createOnboardingDraft`, `buildSoulFromDraft`, `subjectsForStage`, option lists, per-step `validate`. |
| Other consumers | `src/features/settings/sections/Profile.tsx` (Settings, "Intro dobara de", full-screen `Dialog`, `autoFocusFirst={false}`, `initial` = saved soul), `src/features/dev/KitchenSink.tsx` (boxed demo) | Both must keep working after every phase. |
| Guard | `src/features/chat/ChatRoute.tsx` | `/chat` with `'pending'` redirects to `/welcome`; `'checking'` renders the chat skeleton. |
| Router | `src/app/router.tsx` | `/welcome` is inside `shellRoutes`, so desktop shows the full app sidebar around the intro. |
| Copy | `src/copy/index.ts` `copy.onboarding` (around line 2076) | `niniLines`, titles, helpers, options, errors, `roastSamples`, `done`, `welcomeMessage`. Mirrored in `docs/copy-deck.md`. |
| Brand | `Mascot` (`src/components/brand/Mascot.tsx`, moods `idle curious thinking creating celebrating smug shocked sleepy sad peek`, sizes `sm default lg xl`, `interactive`, `niniRef` for tricks), `RuledSheet`, `StickyNote`, `Stamp`, `Highlight` | Reuse; do not add new mascot art. |
| Motion | `src/lib/motion.ts` | `duration { instant .09, fast .15, base .22, slow .36 }`, `ease.out`, `spring.snappy / bouncy / gentle`, `presets` (`enterUp pop slap stampPress shake listItem fadeSwap`), `haptic()`, `useMotionPrefs()`. No ad-hoc timings. |
| Confetti | `src/lib/confetti.ts` `fireConfetti`, `themeConfettiColors` | Already used on finish. |

## 2. Audit findings (evidence from screenshots at 375x667, 390x844, 1440x900)

### 2.1 Clarity problems
1. **NiNi's line is easy to miss.** It sits in a small, muted `RuledSheet` bubble above the card with an 11 px "NiNi" label; the big display title inside the card is what the eye reads. When the line changes between steps nothing animates, so learners never notice NiNi spoke. On short phones with the keyboard open the bubble scrolls out of view.
2. **Two voices compete.** Every step has NiNi's line *and* a card title *and* a helper paragraph saying similar things (for example name: "Oye! Pehle intro ho jaaye?" + "Tera naam kya hai? Ya koi cool nickname?" + "Bas ek naam ya nickname, 30 akshar tak.").
3. **Progress is shown twice** ("Step 4 / 9" top right and 9 tiny dots in the card corner), both low contrast.
4. **The subjects step asks two questions on one screen** (scary and strong) and requires at least one; on phones the second list is below the fold, so learners do not know it exists.
5. **Validation paints every chip red** (the invalid state propagates to all choices), and the error text sits at the bottom of the card, far from the cause. It reads as "the app broke".
6. **The sticky "echo" strip** eats about 60 px at the top, scrolls horizontally, and duplicates answers without purpose.
7. **Desktop shows the whole app shell** (sidebar with chats, folders, profile) around the intro, inviting the learner to leave mid-flow; the card stretches to full height with large empty space.
8. **Footer is ambiguous:** "Wapas" (ghost), "Baad mein" (ghost) and "Aage" sit in one row; "Baad mein" exits the whole intro without confirmation.
9. **The card title uses the display font at a large size** and wraps to 3 lines on phones, pushing the answers down.

### 2.2 Delight gaps
- The only motion today is chip pop-in and a fade between steps. No mascot moods per step, no reaction to answers, no celebration beyond a small confetti burst; sarcasm mostly lives in the roast slider samples.

### 2.3 "Asks the intro again" (fixed in `9785a3b`, keep these guarantees)
Root causes found and fixed:
- `/chat` trusted only `settings.onboarding` in localStorage while the soul lives in IndexedDB. A tab opened **before** the intro finished wrote its stale `onboarding: 'pending'` back on its next settings change (zustand `persist` has no cross-tab sync). Reproduced red/green on a production build.
- Backup import restored the soul but never marked the intro done.

Fix: `onboarding-gate.ts` (the soul wins over the flag), `ChatRoute` and `WelcomeRoute` use it, `Data.tsx` reconciles after import, and `settings.ts` rehydrates on `storage` events (also for account-scoped keys ending in `nini:settings`).

Expected behaviour, not bugs: every origin has its own storage (local dev ports, preview URLs), and once `user-scope.ts` lands a different signed-in account gets its own scope and its own intro.

## 3. Design direction

**Concept: "Admission interview with NiNi."** NiNi interviews the learner like a desi coaching-centre admission desk and fills an **Admit card** live, field by field, in Rough Copy style. The final screen stamps it "ADMITTED" and hands over to the first chat. The exam-world metaphor is native to the product (the quiz already uses hall tickets and OMR sheets) and gives a clear progress object instead of dots.

Rules that keep it on-brand:
- Chrome stays calm (top bar, buttons); personality lives on the **page objects**: NiNi's speech bubble (sticky-note paper), the Admit card (ruled paper, red margin, stamp), and chips that press like stamps.
- Tokens only (`bg-paper`, `bg-sticky`, `hl-1..3`, `shadow-ink`, `--rule`, `--margin`). Fonts: questions in Figtree 600 (not the display face), NiNi's aside in Kalam (`font-hand`), the "ADMITTED" stamp and Admit card title in Bagel (`font-display`) only.
- One signature moment: the Admit card stamp at the end. Everything else is quick and quiet.
- Works in all 6 themes; the default is light Rough Copy.

### 3.1 Layout (full screen, outside the app shell)

```
Phone (< 640)                         Desktop (>= 1024)
+----------------------------------+  +---------------------------------------------------------+
| [<]  ===progress pencil===  Skip |  | [<]        ===progress pencil (max 720)===        Skip |
|                                  |  |                                                         |
| (NiNi xl)  .-------------------. |  |   (NiNi xl)  .------------------------.  +-----------+ |
|            | QUESTION (big)    | |  |              | QUESTION               |  | ADMIT CARD| |
|            | aside / reaction  | |  |              | aside / reaction       |  | name ____ | |
|            '-------------------' |  |              '------------------------'  | stage ___ | |
| [Admit card ribbon: 2 latest]    |  |              [ answer zone, max 560 ]    | ...       | |
| [ answer zone, scrolls ]         |  |                                          |  photo:   | |
|                                  |  |                                          |  buddy    | |
| [========= Aage  -> =========]   |  |              [ Wapas ]   [ Aage -> ]     +-----------+ |
+----------------------------------+  +---------------------------------------------------------+
```
- 640 to 1023: the phone layout centred at max width 600, Admit card as the ribbon.
- The footer is sticky inside the column on every size with `pb-[max(env(safe-area-inset-bottom),0.75rem)]`; on phones the primary button is full width and Back is an icon button in the top bar.
- Height model: `h-dvh` root; top bar and footer `shrink-0`; NiNi stage `shrink-0`; answer zone `min-h-0 flex-1 overflow-y-auto overscroll-contain`. On viewports shorter than 600 px (landscape phones, keyboard open) the mascot shrinks to `lg` and the bubble stays visible; below 420 px height the mascot hides. The answer zone scrolls, never the page.

## 4. Phase 1: foundation, clarity and reliability

Outcome: the same 9 data fields in a clear one-question-per-screen layout outside the shell, sane validation and resumable progress. Keep motion minimal (the existing fade) so Phase 2 can layer animation onto a stable structure.

### Task 1.1: Move `/welcome` out of the app shell
- `src/app/router.tsx`: move the `welcome` route from `shellRoutes` to the top-level `routes` array (next to `quiz`), with `hydrateFallbackElement: <RouteLoading />` and `ErrorBoundary: RouteError`.
- `WelcomeRoute` root: a `data-slot="welcome-route"` wrapper with `flex h-dvh min-h-0 w-full flex-col bg-background text-foreground`. Keep the `checking` early return (render nothing or a centred `Spinner`; no flash of the flow).
- `src/hooks/use-after-route-paint.ts` already lists `[data-slot="onboarding-flow"]`; keep that slot on the flow root so toasts still mount.
- Verify: desktop `/welcome` shows no sidebar; the `/chat` redirect still lands there for a fresh learner; the Settings rerun dialog is unchanged.

### Task 1.2: Split the flow into focused modules (no behaviour change yet)
Create `src/features/soul/onboarding/` and move code there, keeping `@/features/soul/OnboardingFlow` as the public import (re-export) so `Profile.tsx` and `KitchenSink.tsx` compile untouched.
- `use-onboarding-draft.ts`: draft state, step index, `goNext`, `goBack`, `toggleListValue`, `addCustom`, validation and submit (moved from the component). Return a small interface: `{ step, stepIndex, total, draft, error, submitting, update, toggle, addCustom, next, back, goTo }`.
- `NiniHost.tsx`: mascot + speech bubble (Task 1.3).
- `AdmitCard.tsx`: live summary (Task 1.5).
- `steps/*.tsx`: one component per step kind (`NameStep`, `StageStep`, `ScaryStep`, `StrongStep`, `InterestsStep`, `StyleStep`, `VibeStep`, `GoalStep`, `BuddyStep`), each receiving `{ step, draft, update, toggle, addCustom, error }`.
- `OnboardingFlow.tsx`: layout only (top bar, host, answer zone, footer) plus a `variant?: 'page' | 'dialog' | 'embedded'` prop (`dialog` for Settings, `embedded` for the kitchen sink box; both use `h-full` instead of `h-dvh` and hide the page-level skip, because their containers already provide close).
- Keep using the AI Elements `Questionnaire` primitives for semantics (`Questionnaire`, `QuestionnaireItem`, `QuestionnaireChoices`, `QuestionnaireChoice`, `QuestionnaireInput`, `QuestionnaireProgress`, `QuestionnaireError`, `QuestionnaireSkip`, `QuestionnaireActions`), per `docs/ai-elements.md` §4.10. Restyle them; do not replace them.
- Verify: typecheck, lint, build; all three consumers render; finishing still saves a soul and opens the welcome chat.

### Task 1.3: One voice: NiNi asks the question
- Remove the separate card title, the `RuledSheet` NiNi message and the sticky echo strip.
- `NiniHost` renders `Mascot size="xl"` (`lg` below 600 px viewport height) beside a sticky-note speech bubble (`bg-sticky`, `shadow-ink`, 2 px ink border, a small tail pointing at NiNi). Inside it:
  - the **question** (rewritten in NiNi's voice, §7) in Figtree 600, `text-xl sm:text-2xl`, `text-balance`;
  - the **aside** (sarcastic, §7) in `font-hand text-sm text-muted-foreground`;
  - an `aria-live="polite"` region that announces question + aside once per step.
- The question is the `QuestionnaireTitle` (its `id` wired to `aria-labelledby`), so semantics stay correct.
- Drop helper paragraphs that repeat the question; keep only constraints that matter ("30 akshar tak", the privacy line on step 1) as a single `text-xs` line under the control.
- Verify: at 375x420 (keyboard open simulation) on the name step, the bubble and input are both visible.

### Task 1.4: Steps, order and validation
New order (still 9 screens, the same `Soul` fields):

| # | id | Screen | Required | Advance |
| --- | --- | --- | --- | --- |
| 1 | `name` | Name input + "Tujhe kaise bulaun?" with 4 chips (bhai, behen, dost, naam) under it | name + address | Aage / Enter |
| 2 | `stage` | 12 stage cards (2 cols phone, 3 cols desktop) | yes | auto-advance 350 ms after tap |
| 3 | `scary` | Subjects for the stage + custom add | no (0 allowed) | Aage |
| 4 | `strong` | Same list minus scary picks + custom add | no | Aage |
| 5 | `interests` | Interest chips + custom add | at least 1 | Aage |
| 6 | `style` | 4 style cards with a live demo line | yes | auto-advance 350 ms |
| 7 | `vibe` | Hinglish mix (3-way segmented) + roast slider 0 to 5 with a live sample | defaults set | Aage |
| 8 | `goal` | Goal text + month (both optional) | no | Aage, labelled "Skip kar" while both are empty |
| 9 | `buddy` | Persona carousel (phone) / 3x2 grid (desktop) | yes (default preselected) | "Admit kar do" |

- Update `OnboardingStepId`, `ONBOARDING_STEPS`, `echoForStep` (now feeds the Admit card), `createOnboardingDraft` and `buildSoulFromDraft`. Remove the "scary or strong required" rule; the `curious` stage keeps both optional as today.
- `scary` and `strong` are mutually exclusive: a subject picked in one is hidden from the other list (no contradictions in the soul).
- Auto-advance: only on single-choice steps, only on pointer selection (not keyboard arrow focus), cancelled if the learner taps again within the delay; under reduced motion it still advances, without the slide.
- Validation UX: an error renders once, directly under its control group, `role="alert"`; never mark every chip invalid (pass `invalid` only to the group container and keep chips neutral). NiNi's bubble swaps its aside to a short nudge (§7) and the mascot switches to `shocked` for 1.2 s. Aage stays enabled.
- Keyboard: Enter = Aage (except inside multi-line inputs), number keys 1 to 9 select options on desktop single-choice steps, Esc in the page variant opens the skip confirm.
- Verify: walk all 9 steps keyboard-only and with touch emulation; errors appear next to their control at 320 px.

### Task 1.5: Admit card (static in Phase 1)
- `AdmitCard` shows: the title "NiNi Coaching Centre: Admit card" (display font, small), a photo slot (selected buddy avatar via `PersonaAvatar`, else NiNi), and rows Naam, Bulaun, Scene, Darr, Boss, Duniya (interests), Style, Vibe, Goal, each filled from the draft with a muted "____" placeholder while empty.
- Desktop (>= 1024): a sticky right column, 300 px wide. Phone/tablet: a collapsed ribbon under the bubble showing the last 2 filled fields as small paper tags, plus a "Card dekh" button that opens the full card in a bottom `Drawer`.
- Tapping a filled row jumps back to that step (`goTo`) and keeps later answers.
- Verify: rows update while answering; jumping back and forward keeps the data.

### Task 1.6: Top bar, progress and skip
- Top bar: back icon button (left, hidden on step 1), progress, "Baad mein" (right). Exactly one progress indicator: a pencil line (`QuestionnaireProgress` with `aria-valuenow/min/max`) that fills `step / total` across a ruled strip, with "3 / 9" as `sr-only` text plus a small visible `font-mono text-xs` label on desktop.
- "Baad mein" opens a confirm (`Drawer` on phones, `Dialog` on desktop): title "Intro chhod de?", body "Bina intro ke main generic teacher ban jaungi. Baad mein Settings se kabhi bhi kar sakta hai.", actions "Haan, baad mein" (calls `onSkip`) and "Nahi, karte hain" (primary, closes).
- Verify: cancelling the confirm returns focus to the skip button; skipping lands on `/chat` with the existing intro card in the empty state.

### Task 1.7: Resume an unfinished intro
- Persist `{ v: 1, draft, stepIndex }` to `sessionStorage` under `nini:onboarding-draft` (wrap with `scopedKey` from `@/lib/user-scope` once that file is committed) on every change, debounced 200 ms. Restore on mount in the `page` variant only (the Settings rerun starts from `initial`). Clear it on finish and on skip.
- Validate restored data with the step validators and option lists; on any mismatch start fresh.
- Verify: reloading on step 5 resumes at step 5 with the answers; finishing clears it.

**Phase 1 acceptance:** no sidebar on `/welcome`; one question per screen, asked by NiNi; one progress indicator; no red-everything validation; the Admit card reflects answers; reload resumes; the Settings rerun and kitchen sink still work; no horizontal overflow from 320 to 1440 px; the gate scenarios in §8.2 pass.

## 5. Phase 2: motion and feel

All animation uses `src/lib/motion.ts`; transform and opacity only (plus `background-size` for the highlighter); enter <= 360 ms; interruptible; everything off or reduced to a short opacity fade under `useMotionPrefs().reduced`.

### Task 2.1: Step transitions
- Wrap the bubble content and the answer zone in `AnimatePresence mode="popLayout" initial={false} custom={direction}`; `direction = +1` on next, `-1` on back.
- Variants: enter from `{ x: 28 * dir, opacity: 0 }` to `{ x: 0, opacity: 1 }` with `spring.gentle`; exit to `{ x: -20 * dir, opacity: 0 }` in `duration.fast`. Reduced motion: opacity only, `duration.fast`.
- The top bar, footer and Admit card never re-mount; only their contents update.
- Verify: a rapid double tap on Aage advances exactly once (a transition lock released on `onExitComplete`).

### Task 2.2: NiNi speaks
- Typing reveal for the question: reveal word by word over `min(600 ms, 35 ms x words)`. Render the full text invisibly underneath to reserve height (no layout jump), mark the animated copy `aria-hidden`, and keep the full text available to screen readers.
- A tap on the bubble or any key press finishes the reveal instantly.
- The bubble enters with `presets.slap` once per step.
- Reduced motion: no typing, no slap.

### Task 2.3: Mascot moods and tricks
- Mood per step: name `curious`, stage `thinking`, scary `shocked`, strong `smug`, interests `curious`, style `thinking`, vibe `smug`, goal `thinking`, buddy `celebrating`; validation nudge `shocked` for 1.2 s; while saving `creating`.
- On the first visit to each step play one trick (`niniRef.current?.trick()`), at most once per step and never while typing.
- The mascot is `interactive` (tap plays a trick) and decorative for screen readers.

### Task 2.4: Answer micro-interactions
- Chips and cards: `whileTap={{ scale: 0.96 }}`, the selected state springs in a check (`spring.snappy`), `haptic('tap')`.
- Multi-select lists stagger in with `presets.listItem` (<= 40 ms per item, max 6 items, the rest together).
- Roast slider: the thumb label shows the level emoji, the sample text cross-fades (`presets.fadeSwap`), and at level 5 the bubble wiggles once (`presets.shake` at half amplitude, skipped under reduced motion).
- A custom "Jod de" chip appears with `presets.pop`.

### Task 2.5: The Admit card comes alive
- When a field gets a value, its row writes in with a highlighter swipe (`background-size 0% to 100%`, 350 ms, `ease.out`) and the ribbon tag slides up (`presets.enterUp`).
- The buddy photo swaps with a cross-fade and a 2 deg tilt.
- The pencil progress fills with `spring.gentle`.

**Phase 2 acceptance:** smooth on a mid-range phone (no layout-property animation, no long tasks over 50 ms during transitions), no layout jump while typing, all motion off under reduced motion, no double advances.

## 6. Phase 3: personality, finale and hardening

### Task 3.1: Reactions engine
- New `src/features/soul/onboarding/reactions.ts` with `reactionFor(stepId, draft): string | null`. It picks a line from pools in `copy.onboarding.reactions` using `pickLine` (`src/copy/pick.ts`) with a stable seed per answer, so the same answer never flickers between lines.
- Trigger after a selection settles (250 ms debounce) and show it in the bubble's aside slot with `presets.fadeSwap`; the question stays put.
- Tone rules: `settings.copyTone === 'seedha'` or roast level 0 uses only the `soft` pool. The roast level is known from step 7 onward; before that, use level 2 intensity.
- Coverage: every stage option, the top 8 subjects (generic fallback otherwise), each interest, each style, each Hinglish mix, every roast level, an empty goal, each built-in persona, and a `nudges` entry for every validation error.

### Task 3.2: Finale ceremony
After "Admit kar do":
1. The footer button shows a `Spinner` and "Form jama ho raha hai..." while `onDone` runs (mascot `creating`).
2. On success the Admit card scales to centre (desktop) or slides up full width (phone) with `spring.gentle`; an "ADMITTED" `Stamp` slams in (`presets.stampPress`, rotate -8 deg) with `haptic('success')`, `fireConfetti` using theme colours, and NiNi `celebrating` plus one trick. Copy: "Admission pakka, {name}! Ab bhaagne ka option nahi hai."
3. After 1.4 s, or on a tap of "Chal padhte hain", navigate to the welcome chat. Under reduced motion: no confetti, the stamp appears without movement, navigate after 600 ms.
4. A failure keeps the learner on step 9 with the inline error, mascot `sad`, and retry via the same button (existing behaviour).
- Implementation: today `WelcomeRoute.handleDone` saves and navigates inside `onDone`. Split it: `onDone` saves and returns the thread id; `OnboardingFlow` plays the ceremony and then calls a new `onFinished(result)` prop that navigates. The Settings rerun dialog plays a short version (stamp only, 800 ms) and then closes.

### Task 3.3: Accessibility and responsive hardening
- Focus: on each step move focus to the first control (pointer: fine) or the question heading (touch) without scrolling the page; return focus to the trigger when the Admit drawer or skip confirm closes.
- Contrast: the bubble, chips and Admit card stay readable in all 6 themes (check Rough Copy, Raat 2 Baje and Diwali Dhamaka at minimum).
- Targets >= 44 px, inputs >= 16 px, safe-area padding top and bottom, `h-dvh`, no horizontal scroll at 320 px; landscape phone (844x390) keeps question, controls and footer usable.
- Both `prefers-reduced-motion` and `settings.motion === 'reduced'` are honoured.

### Task 3.4: Docs, copy deck, kitchen sink, README
- `docs/design-system.md` "First run" section: replace the bullets with the layout, Admit card, motion and finale spec from this plan.
- `docs/copy-deck.md`: the new onboarding copy, reactions and nudges.
- `src/features/dev/KitchenSink.tsx`: the embedded variant, a static Admit card and a finale preview button.
- `README.md` feature row "Soul, onboarding and memory": mention the admission interview and Admit card; run `npm run check:readme`.

**Phase 3 acceptance:** every step reacts to at least one answer; sarcasm targets exams and concepts only; Seedha tone has no jokes; the finale works on success and failure; the full QA matrix in §8 passes.

## 7. Copy (Hinglish, Roman script, no em or en dashes)

Put every string in `copy.onboarding`; never hard-code. The question is the bubble headline and the aside is the Kalam line. Starting copy (tune freely, keep the voice):

| Step | Question | Aside |
| --- | --- | --- |
| name | "Pehle naam bata, admission form khaali nahi jaata." | "Nickname bhi chalega. Roll number mat dena." |
| stage | "Aajkal kis race mein daud raha hai?" | "Koi race nahi? General bhi valid jawab hai." |
| scary | "Kaunse subject se raat ko neend nahi aati?" | "Sach bata, yahan koi teacher nahi dekh raha." |
| strong | "Aur kisme tu already Sharma ji ka beta hai?" | "Thoda flex allowed hai." |
| interests | "Tera time kahan jaata hai? Wahi se analogies banaungi." | "Cricket, memes, rasoi, sab chalega." |
| style | "Dimaag mein baat kaise ghusti hai?" | "Galat jawab nahi hai, bas tera tarika." |
| vibe | "Bhasha kitni desi, aur roast kitna tez?" | "Slider ghuma, main sample sunati hoon." |
| goal | "Koi goal ya deadline sar pe hai?" | "Nahi hai toh bhi chalega, chill bhi ek goal hai." |
| buddy | "Ab apna study buddy chun. Main bhi option mein hoon, hint hint." | "Baad mein Settings se badal sakta hai." |

Reaction examples (2 to 4 lines per key):
- stage `jee`: "JEE? Matlab coaching, chai aur 3 baje wali motivation reels. Samajh gayi."
- stage `working`: "Office ke baad padhai? Respect. Meeting jitni lambi nahi samjhaungi."
- stage `curious`: "Bina exam ke padhna? Tu toh asli gyaani nikla."
- scary `Physics`: "Physics se darr? Newton bhi pehle seb se dara tha."
- scary empty: "Kisi se darr nahi? Confidence dekh ke main hi darr gayi."
- strong `Maths`: "Maths mein boss? Toh baaki sab tujhe calculator bulate honge."
- interest `cricket`: "Cricket! Ab har formula ko over aur run mein todungi."
- style `exam-hacks`: "Seedha marks ki baat. Jugaadu Senior proud hai."
- roast 0: "Bilkul shanti. Main itni sweet bhi ho sakti hoon."
- roast 5: "Full roast? Concept ki band bajegi, tujhe sirf pyaar milega."
- buddy `sharma-ji-ka-beta`: "Sharma ji ka beta? Bold choice. Comparison free mein milega."

Validation nudges: name empty "Naam ke bina admit card pe kya likhun, 'Mr. Mystery'?"; address "Ek chun le, warna main confuse hoke 'aap' bolne lagungi."; stage "Ek race toh chun, General bhi chalega."; interests "Ek interest toh de, warna analogies ghar se laaun?"; style "Ek tarika chun le, sab valid hain."

Rules (from `docs/copy-deck.md`): roast the concept, exam or situation, never the learner's intelligence, looks, family, money, identity, gender, region or mental health. No profanity beyond "yaar", "arre", "uff". Use `g(addressAs, masc, fem, neutral)` for gendered verbs once `addressAs` is known.

## 8. QA (run after every phase)

### 8.1 Commands
`npm run typecheck && npm run lint && npm run build` (plus `npm run check:readme` when docs change). Unrelated in-progress edits may break the shared working tree; if so, verify your diff in a clean `git worktree` from `HEAD` and commit only your hunks.

### 8.2 Gate scenarios (must stay green)
Run with Playwright against `vite preview` (a production build), **not** the dev server: Vite dev reloads every open tab on dependency optimisation and hides cross-tab bugs.
1. Fresh browser: `/chat` redirects to `/welcome`.
2. Soul in IndexedDB + `onboarding: 'pending'` in `nini:settings`: `/chat` stays and the flag heals to `done`.
3. Same as 2 on `/welcome`: redirects to `/chat`.
4. Two tabs: tab A on `/settings/appearance` holds `pending`, tab B writes `done`, tab A toggles a switch: `nini:settings` still says `done`.
5. Backup import with a soul on a fresh browser: the intro is not shown afterwards.
6. Finish the intro and reload `/chat`: no intro. Skip the intro and reload: no intro, the intro card shows.

### 8.3 Flow matrix
- Viewports: 320x568, 360x740, 375x667, 390x844, 430x932, 844x390 (landscape), 768x1024, 1024x768, 1440x900.
- Themes: Rough Copy, Raat 2 Baje, Diwali Dhamaka. Motion: full and reduced.
- Input: touch emulation, mouse, keyboard only (Tab, Enter, Esc, number keys).
- For each: walk all 9 steps, trigger every validation error, jump back from step 9 to step 1 via the Admit card, reload mid-flow (resume), skip with confirm, finish (success), finish with a forced save failure (block the IndexedDB write), and the Settings rerun from `/settings/profile`.
- Assert: no horizontal overflow, no console errors, the question bubble is always inside the viewport, the footer is never covered by the keyboard (`interactive-widget=resizes-content` is set in the viewport meta), focus is visible, exactly one progress indicator, no hit target below 44 px.

## 9. Delivery

- One commit per task (or per tightly coupled pair), Conventional Commits (`feat(onboarding): ...`, `fix(onboarding): ...`), with the trailer `Co-authored-by: Copilot <223556219+Copilot@users.noreply.github.com>`.
- Push to `main` after each phase passes §8; Vercel auto-deploys. Re-run §8.2 against production after the push.
