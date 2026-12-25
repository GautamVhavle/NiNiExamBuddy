---
name: "Frontend conventions"
description: "Conventions for React + Vite + TypeScript + Tailwind v4 + shadcn/ui + Motion frontend code"
applyTo: "src/**/*.ts,src/**/*.tsx,src/**/*.css"
---

# Frontend conventions

**Read [`docs/design-system.md`](../../docs/design-system.md) before building UI** (look, motion, layout), **[`docs/ai-elements.md`](../../docs/ai-elements.md) before any chat surface** (mandatory AI Elements composition; upstream docs vendored in `docs/vendor/shadcn/`), and **[`docs/copy-deck.md`](../../docs/copy-deck.md) for every string**. This file is the short checklist.

## Code

- React 19 function components with hooks. TypeScript strict; no `any`; `import type`. No semicolons; single quotes.
- Features live in `src/features/<feature>/`; shared layout in `src/components/layout/`; brand objects in `src/components/brand/`; shadcn output in `src/components/ui/` (add with `npx shadcn@latest add <name>`, follow the `shadcn` skill).
- State: local first; app settings in `useSettings` (zustand, `src/stores/settings.ts`); persistent data only through `src/lib/repos/*` (Dexie). Consult `react-state-management` before adding anything new.
- API calls only through typed modules (`src/lib/api.ts` plus `api-error.ts`/`sse.ts`, `src/features/chat/transport.ts`).
- Every user-visible string lives in `src/copy/` (seeded from `docs/copy-deck.md`): labels plain, jokes in helper lines/placeholders/toasts/loading/empty states, rotating pools via `pickLine`, `g()` for verb gender, Seedha mode respected.

## Look & consistency

- Tokens only: semantic colours (`bg-paper`, `text-foreground`, `bg-primary`, `bg-sticky`, `hl-1..3`), the z-index, radius and shadow tokens. No raw hex, arbitrary z-index or one-off shadows.
- Non-chat pages use `PageShell` + `PageSection`; settings rows use `SettingRow`; empty/error states use `EmptyState` / `ErrorState`. Never invent a bespoke page layout.
- Personality lives on the "page" objects (ruled sheet, sticky notes, highlighter, stamps, report card). Chrome stays quiet.
- **AI Elements are mandatory** for chat: Chat (Message Scroller), Message, Bubble, Reasoning, Chain of Thought, Sources, Inline Citation, Prompt Input, Model Selector, Suggestion, Context, Checkpoint (Marker), Code Block, Questionnaire — composed exactly per `docs/ai-elements.md` §4. Never hand-roll what exists.
- Base UI flavour: polymorphism via the `render` prop, never `asChild`. Copy examples from the `base` docs.
- Brand look = variants added to `src/components/ui/*` (`Bubble variant="sticky"`, `Button variant="stamp" | "tab"`) + tokens; keep upstream exports and props intact.
- Use `Item` for list/settings rows, `Empty` for empty states, `Field` for forms, `shimmer`/`scroll-fade-*` utilities, `typeset typeset-nini` for markdown.

## Unbreakable layout

- `min-w-0` on flex/grid text children; `break-words [overflow-wrap:anywhere]` on user content.
- Code, tables, math and diagrams in `max-w-full overflow-x-auto` wrappers — the page never scrolls sideways.
- `dvh` not `vh`; safe-area padding on fixed bottom UI; inputs ≥ 16 px; touch targets ≥ 44 px; no hover-only actions.
- Phones: overlays are bottom drawers or full-screen pages; desktop: sheets/dialogs.
- Every async view has skeleton, empty and error states; every route has an error boundary.

## Motion & feel

- Use `src/lib/motion.ts` (durations, easings, springs, presets, `haptic`) — no ad-hoc timing values.
- Animate only transform/opacity (and clip-path/background-size for highlighter); enter ≤ 360 ms; interruptible; respect `useMotionPrefs()` / reduced motion.
- Animate turn containers, never streamed tokens. Implement the signature moments in design-system §3 exactly; don't add extra decorative animation.

## Accessibility

- Keyboard-complete, visible focus, labelled icon buttons, `aria-pressed` on toggles, WCAG AA contrast in all 6 themes, live region announces reply completion only.

## Verify

- Add new components/states to `/dev/kitchen-sink`; check at 360 px and 1440 px in one light and one dark theme.
- `npm run typecheck && npm run lint && npm test && npm run build`. Add focused `node:test` unit tests for boundary/security helpers; do not add a test framework.
