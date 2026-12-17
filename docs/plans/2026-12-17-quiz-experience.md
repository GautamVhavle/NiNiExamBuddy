# Quiz exam experience: stealth Buddy, streaming replies and responsive desk

> **For the implementing agent:** work the tasks in order. Verification stays
> `npm run typecheck && npm run lint && npm run build && npm run check:readme`,
> plus temporary Playwright checks from `/tmp` at 360, 390, 768, 1024 and
> 1440 px. Do not add a test framework or committed tests.

**Goal:** make the full-screen exam hall feel composed on every screen, make
Cheater Buddy stream its replies, and turn teacher visits into a tense hide-and-
seek moment where the learner can duck in time and feel safe.

**Status:** implemented and verified. Typecheck, lint, build, README check,
responsive matrix (360, 390, 768, 820, 1024 and 1440 px), streaming/collapse,
reduced motion, dark theme, patrol paths, dialog pause, keyboard `Esc` and the
full 5-question result/report flow all passed against a temporary QA copy.

**Architecture:** `ExamShell` becomes a viewport-height app frame with one inner
scroll region and an in-flow buddy dock, so the fixed overlay that covered Next
and options is removed. `CheaterBuddy` owns a small patrol state machine
(`calm → warning → watching | caught → confiscated`) and streams local replies
with timed chunks. A presentational `InvigilatorOverlay` paints the warning
nerves, peeking teacher, scan beam and caught stamp over the exam hall.

**Tech stack:** React 19, TypeScript strict, Tailwind CSS v4, Motion, lucide-
react, existing Rough Copy tokens and copy deck.

**Scope:** quiz exam hall, `CheaterBuddy`, `QuizQuestionCard` footer/layout,
quiz copy, design-system/copy-deck/README updates and this plan. Launcher,
sheet, result and report screens stay behaviourally unchanged.

---

## Task 1: Stop the overlap with an in-flow exam desk

**Files:** `src/features/quiz/QuizPlayRoute.tsx`,
`src/features/quiz/CheaterBuddy.tsx`, `src/features/quiz/QuizQuestionCard.tsx`,
`src/index.css`

- Change `ExamShell` to `h-dvh overflow-hidden` flex column; header is a
  non-scrolling row.
- Keep waiting/error/result/report content inside `min-h-0 flex-1
  overflow-y-auto overscroll-contain` scroll regions.
- Move the paper question area into a scrollable `motion.main`; inside it keep
  the max-width grid (hall ticket + card) with normal padding and remove the
  `pb-32`/`pb-36` fixed-overlay spacer.
- Render `CheaterBuddy` as the last sibling after the main region, inside its
  own bottom dock (`shrink-0`), right-aligned in the same `max-w-6xl` frame on
  ≥640 px and full width on phones. It no longer uses `position: fixed`.
- Remove the expanded-buddy `padding-bottom: 22rem` CSS rule.
- Pass `stickyFooter={false}` in exam mode so the footer flows with the paper
  and Next never covers an option; make the footer a single row where Chit/Hint
  and Next can share the row on phones without wrapping into a tall stack.

**Done when:** the Next button, option D and buddy never intersect bounding
boxes at 360×800, 390×844, 768×600, 820×1180, 1024×768 and 1440×900, and every
route scrolls inside the viewport with no horizontal overflow.

## Task 2: Stream Cheater Buddy replies

**Files:** `src/features/quiz/CheaterBuddy.tsx`, `src/index.css`,
`src/copy/index.ts`

- Keep the existing deterministic nudge → eliminate → reveal pressure logic.
- Add a `BuddyMessage.streaming` flag. On send, append the user bubble and an
  empty buddy bubble, then reveal the computed reply in character-safe chunks
  over roughly 0.6–1.5 s (codepoint step based on length, short initial pause,
  scroll follows the live edge).
- Show a blinking block caret while streaming; disable only Submit while
  streaming so the learner can type the next question.
- With reduced motion, place the full reply immediately.
- Fix collapse: the chevron/header controls message history (`expanded`)
  instead of messages staying open forever once any message exists.
- If the teacher catches Buddy mid-reply, cut the bubble with an ellipsis and
  mark it interrupted; after the cooldown add the "aadhi baat pakdi gayi" note.
- Announce completion through a polite status without turning the streaming
  log into a rapid-fire live region (`aria-busy` on the log).

**Done when:** the first buddy reply visibly grows over time, the caret clears,
the same pressure sequence still works, reduced motion drops full text at once,
and collapsing hides the history again.

## Task 3: Teacher patrol — hide in time or get caught

**Files:** `src/features/quiz/CheaterBuddy.tsx`,
`src/features/quiz/InvigilatorOverlay.tsx` (new), `src/index.css`,
`src/copy/index.ts`

- Replace the simple `teacherHere` swap with patrol phases:
  - `calm`: random patrol timer (about 14–28 s, restarted per question).
  - `warning` (~3.2 s): Buddy switches to an urgent paper card with warning
    copy, a draining time bar, a prominent `Chhupa le` button and `Esc` as an
    equivalent shortcut. Input/Send are unavailable. Screen edges pick up a
    subtle nervous glow.
  - `watching` (~4.8 s): only if the learner hid in time. The dock disappears,
    the teacher peeks down from the top of the exam hall with scanning eyes,
    a soft scan beam and a "nazar daal rahe hain" ribbon. When the teacher
    leaves, Buddy returns with a safe message and a `Bach gaya ×N` count in
    the header; haptic success.
  - `caught` (~4.8 s): if the warning expires while Buddy is still out. The
    teacher peeks with a caught stamp (`PAKDE GAYE!`) and stronger vignette,
    the screen nudges (not under reduced motion) and haptic error fires.
  - `confiscated` (10 s): the dock shows a red "Buddy zabt" slip with a
    countdown and progress bar; no input. Then Buddy returns with a short
    warning message.
- Teacher patrol pauses and cancels cleanly while the Chits dialog or leave
  confirmation is open, while the tab is hidden, when the quiz finishes, and on
  question unmount. The next patrol is rescheduled rather than firing into a
  dialog.
- Do not change quiz scoring or reveal correctness when a teacher event
  happens; only Buddy availability is affected.
- Add one sr-only live status for warning/watching/caught announcements; the
  visual overlay is `aria-hidden` and pointer-events none.
- Reduced motion: opacity-only transitions, no screen shake, no scan beam, no
  pupil movement.

**Done when:** hiding during the warning yields the safe path; waiting yields
the caught path; `Esc` hides; opening a dialog delays patrols; the dock never
overlaps any control in any phase; repeated question transitions leave no
stale timers.

## Task 4: Copy, docs and verification

**Files:** `src/copy/index.ts`, `docs/copy-deck.md`,
`docs/design-system.md`, `README.md`, `PLAN.md` if a matching follow-up
references Cheater Buddy/teacher.

- Add Hinglish copy keys for warning, hide action, watching ribbon, caught
  stamp/confiscation countdown, safe return, streaming status and interrupted
  reply. Keep copy Roman-script Hinglish, no em/en dashes.
- Document the dock layout, streaming reply and patrol states in the design
  system and copy deck; update the quiz bullet in README.
- Ticking follow-up items in `PLAN.md` only when one exists verbatim.

**Verification**
- `npm run typecheck`, `npm run lint`, `npm run build`, `npm run check:readme`.
- Playwright QA: viewport matrix, bounding-box overlap check, streaming growth
  check, collapse check, reduced-motion check, safe and caught patrol paths,
  dialog pause, keyboard `Esc`, and a full 5-question pass into the result and
  report screens, with zero console/page errors.
