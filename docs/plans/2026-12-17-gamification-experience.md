# Gamification retention pass: daily missions, live pixel fire & brain

> Status: implemented and verified. Verification commands and the browser QA
> matrix are listed at the end.

## Why

NiNiExamBuddy already tracks Dimaag Points, streaks, five ranks, a daily goal,
mastery and quiz history, but the loop mostly tells the learner what happened.
It does not clearly tell them what to do next, and the sidebar chip still used
system emoji (🔥 / 🧠) that clashed with the app's pixel-character identity.

The goal is a healthy habit loop for students: return because the next small
win is visible and satisfying, never because the app guilt-trips them. The
product rule stays "celebrate, never guilt-trip".

## Brainstorm: what makes a learning habit sticky?

Considered against the current local-first, opt-in gamification:

| Idea | Why it works | Decision |
| --- | --- | --- |
| **Daily missions (3 small actions) + one-time bonus** | Turns a vague daily goal into three concrete, achievable steps that span the whole app (chat, feedback stamp, quiz). Gives a clear next action every day. | **Chosen.** +15 Dimaag Points once per day when all three are done. |
| **Live pixel flame (streak) and brain (points)** | Makes progress feel alive and matches NiNi and the pixel teachers. Replaces emoji with original 12×12 canvas art that stays crisp at 16–40 px. | **Chosen.** One shared clock, reduced-motion static frame, idle/lit palettes. |
| **Clearer sidebar chip** | 🔥 4 · 🧠 132 is ambiguous without labels and looks different on every OS. Two recognizable pixel glyphs with tight numbers read cleanly at compact width. | **Chosen.** |
| **Daily goal completion toast + haptic** | Celebrates crossing the target right when it happens, without waiting for a visit to `/progress`. | **Chosen.** One prioritised toast: mission bonus → daily goal → streak day. |
| **Legacy mission repair** | Learners who already finished all three actions today before the mission bonus shipped should not be silently skipped. | **Chosen.** Idempotent, serialized claim with a deterministic per-day event id. |
| Streak freeze / shields | Reduces guilt after a missed day. | Deferred. Needs a clear local-only rule and UI; not required for the first pass. |
| Collectible stickers / achievements wall | Collection is a strong long-term pull. | Deferred. Best added once missions prove useful; avoids overcrowding `/progress`. |
| Weekly recap / shareable streak card | Identity and sharing. | Deferred. Quiz report cards already cover share text. |
| Leaderboards / public comparison | Competitive pull. | Rejected. The app is local-first and the progress page promises "Koi comparison nahi". |
| Loss-aversion nudges, guilt notifications, random loot | Raises anxiety and hurts trust. | Rejected on product and ethics grounds. |

## What ships

### 1. Pixel flame and brain

- New `src/lib/pixel-glyphs/` module: two original 12×12 sprites painted on a
  DPR-aware canvas with a shared 60 fps clock, offscreen pause, idle/lit
  palettes and a static frame under reduced motion.
- Flame: 4-frame tip sway, flickering hot core, rising embers only when lit
  (`streak > 0`).
- Brain: 4-step neural fold pulse plus a blinking spark only when lit
  (`totalPoints > 0`).
- `PixelGlyph` (`src/components/brand/PixelGlyph.tsx`) is decorative
  (`aria-hidden`); the number and aria label next to it carry meaning.
- Used in the sidebar `PointsChip`, `StreakCard` (40 px), `DailyGoalCard`
  (16 px), `DailyMissionsCard` header (30 px), `ProgressGuide` streak/mastery
  icons and the Settings daily-goal label. Emoji are gone from these surfaces.

### 2. Daily missions

- `shared/progress.ts`: three missions — `learn-turn` ("Ek doubt poochh"),
  `got-it` ("Samajh aa gaya stamp"), `quiz-answer` ("Ek quiz sawaal sahi kar")
  — plus `POINTS.dailyMissionBonus = 15`.
- Progress event type gains `'mission-complete'` (also accepted by backup
  import validation). The event id is deterministic (`mission-complete:DAY`)
  so two open tabs cannot pay the bonus twice.
- `recordProgress` pays the bonus inside the same serialized queue when the
  third mission lands; `claimDailyMissionBonus` repairs days completed before
  the feature shipped. Both share `finishProgressWrite` so rank-up, streak
  qualification and daily-goal crossing stay consistent.
- `DailyMissionsCard` on `/progress`: compact three-row grid (three columns
  from `sm`), progress pill (`1/3 done`), done rows with green check, reward
  line `Teeno done pe +15 bonus` or the claimed message. `ProgressGuide` adds
  a plain-language "Aaj ke 3 kaam" entry.

### 3. Celebration feedback

- `announceProgress` shows at most one toast per event, in priority order:
  mission bonus (`haptic('success')` + toast), daily goal (`haptic('success')`
  + `{points}/{goal}` toast), then first qualifying streak day.
- `streakPlusOne` copy drops the 🔥 emoji.
- The kitchen sink gains a missions preview next to the existing progress
  samples.

### 4. Onboarding name input fix

- `QuestionnaireInput` no longer forces `h-8` with `sm:min-h-0`; it keeps
  `min-h-11` on every viewport, so desktop no longer collapses the name field
  to 32 px.
- The onboarding answer zone gets `p-1` so the 3 px focus ring and input
  border are no longer clipped at the scroll container's top/left edge.

## Constraints

- Local-first: no new table, no server dependency; one additive event type.
- Gamification remains off by default; every write is a no-op while off.
- Copy stays Roman-script Hinglish; toasts never guilt-trip.
- Reduced motion: glyph canvases render a single calm frame; motion wrappers
  in `PointsChip` still snap.

## Verification

- `npm run typecheck && npm run lint && npm run build && npm run check:readme`.
- Temporary QA copy + Playwright:
  - onboarding name input at 1440×900 and 390×844: height 44 px, focus ring
    fully inside the scroll region;
  - progress page at 360×800, 390×844 and 1440×900 in light and dark themes:
    no horizontal overflow, 1/3 and 3/3 mission states readable, sidebar chip
    fits at 360 px;
  - glyph canvases differ across frames when live and stay identical under
    reduced motion (flame + brain);
  - module-level test of `recordProgress` + `claimDailyMissionBonus`: bonus
    paid once on the third mission, never twice, legacy repair pays once,
    streak/day-goal flags correct.
