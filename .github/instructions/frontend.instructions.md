---
name: "Frontend conventions"
description: "Conventions for React + Vite + TypeScript + Tailwind v4 + shadcn/ui + Motion frontend code"
applyTo: "src/**/*.ts,src/**/*.tsx,src/**/*.css"
---

# Frontend conventions

**Read [`docs/design-system.md`](../../docs/design-system.md) before building UI.** It is the source of truth for look, motion and layout; this file is the short checklist.

## Code

- React 19 function components with hooks. TypeScript strict; no `any`; `import type`. No semicolons; single quotes.
- Features live in `src/features/<feature>/`; shared layout in `src/components/layout/`; brand objects in `src/components/brand/`; shadcn output in `src/components/ui/` (add with `npx shadcn@latest add <name>`, follow the `shadcn` skill).
- State: local first; app settings in `useSettings` (zustand, `src/stores/settings.ts`); persistent data only through `src/lib/repos/*` (Dexie). Consult `react-state-management` before adding anything new.
- API calls only through typed modules (`src/lib/api.ts`, `src/features/chat/transport.ts`).
- Every user-visible string lives in `src/copy/` in Hinglish (Roman script).

## Look & consistency

- Tokens only: semantic colours (`bg-paper`, `text-foreground`, `bg-primary`, `bg-sticky`, `hl-1..3`), the z-index, radius and shadow tokens. No raw hex, arbitrary z-index or one-off shadows.
- Non-chat pages use `PageShell` + `PageSection`; settings rows use `SettingRow`; empty/error states use `EmptyState` / `ErrorState`. Never invent a bespoke page layout.
- Personality lives on the "page" objects (ruled sheet, sticky notes, highlighter, stamps, report card). Chrome stays quiet.
- Use the component inventory (design-system §6): AI Elements for chat (Chat, Message, Reasoning, Prompt Input, Suggestion, Sources, Model Selector), Streamdown for markdown, shadcn for everything else. Don't hand-roll what exists.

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
- `npm run typecheck && npm run lint && npm run build`. Do not add tests.
