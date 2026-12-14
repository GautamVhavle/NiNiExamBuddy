# Vendored shadcn/ui docs (reference only)

Snapshots of the official shadcn/ui **Base UI** docs (`https://ui.shadcn.com/docs/<path>.md`), taken 2026-12-14, so coding agents have the exact APIs offline. Source: https://github.com/shadcn-ui/ui — MIT License, © shadcn.

- `ai-elements/` — the AI Elements patterns we use (see `docs/ai-elements.md` for how).
- `components/` — the shadcn components those patterns are built on. `*.api.md` = full headless API (props, data attributes, hooks).
- `utils/` — `shimmer`, `scroll-fade`, `typeset`.
- `helpers/ai-sdk.md` — `@shadcn/helpers/ai-sdk` `createChat()` for scripted, model-free conversations (kitchen sink).

The `@/lib/ai`, `@/lib/message-animations` and `@/components/markdown` imports inside the demos are docs-site helpers: `@/lib/ai` = `createChat`/`getMessageText` from `@shadcn/helpers/ai-sdk`; `@/components/markdown` = our `src/features/chat/Markdown.tsx`; message animations = `src/lib/motion.ts` presets.

If live docs disagree with a snapshot, the live docs win — refresh with:

```bash
curl -s https://ui.shadcn.com/docs/ai-elements/base/<name>.md -o docs/vendor/shadcn/ai-elements/<name>.md
```
