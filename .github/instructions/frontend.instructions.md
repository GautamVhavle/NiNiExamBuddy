---
name: "Frontend conventions"
description: "Conventions for React + Vite + TypeScript + Tailwind v4 + shadcn/ui + Motion frontend code"
applyTo: "src/**/*.ts,src/**/*.tsx,src/**/*.css"
---

# Frontend conventions

- React 19 function components with hooks. TypeScript strict; no `any`; use `import type`. No semicolons; single quotes in TS/TSX.
- **Styling:** Tailwind CSS v4 (`@import "tailwindcss"` in `src/index.css`, plugin configured in `vite.config.ts`). Use shadcn/ui components and semantic tokens (`bg-background`, `text-muted-foreground`, `border-border`, `bg-primary`) — avoid raw hex values and ad-hoc palette colors when a semantic token exists.
- **shadcn/ui:** When initialized, add components with `npx shadcn@latest add <name>` and follow the `shadcn` skill (composition, variants, forms, chat rules in `.github/skills/shadcn/`).
- **Accessibility:** keyboard support, visible focus, labels and aria attributes, 4.5:1 contrast, minimum 44px touch targets, and `prefers-reduced-motion` support.
- **Chat UI:** design for streaming text, auto-scroll, long messages and code blocks, empty/loading/error states, retry, and mobile layouts.
- **Motion:** use Motion (`motion/react`) sparingly and purposefully; animate `transform` and `opacity`; follow the `animate`, `emil-design-eng`, and `review-animations` skills.
- **State:** local state first. Consult `react-state-management` before adding a store or data-fetching library. Keep API calls in a typed module (e.g. `src/lib/api.ts`).
- **Visual direction:** avoid generic templated visuals; use `frontend-design` and `ui-ux-pro-max` for a distinctive look agreed with the user.
