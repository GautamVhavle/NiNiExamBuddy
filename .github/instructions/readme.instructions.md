---
name: "README and docs assets"
description: "Rules for README.md and docs/assets/readme artwork: freshness, links, copy, metadata and image budgets"
applyTo: "README.md,docs/assets/readme/**"
---

# README and docs assets

`README.md` is the product's front door. Read [`docs/README-MAINTENANCE.md`](../../docs/README-MAINTENANCE.md) for the section-by-section source map and artwork refresh steps before editing.

## Before finishing any change

- If your change touches a user-facing feature, screen, route, character, theme, keyboard shortcut, script, env var, stack dependency or architecture detail, update `README.md` in the same change.
- Run `npm run check:readme`. Fix every reported failure; it covers relative links and images, in-page anchors, alt text, AUTO blocks, theme coverage, `og.png` metadata, env docs, em dashes and size budgets.
- If you changed `shared/personas.ts`, run `npm run sync:readme` to refresh the cast table. If you changed key dependency versions in `package.json`, run it for the stack table too.
- Refresh `docs/assets/readme/hero-light.png`, `hero-dark.png`, `crew.png`, `loop-light.png`, `loop-dark.png`, `flow-light.png`, `flow-dark.png`, `social-preview.png` or the five screenshots (`chat.png`, `characters.png`, `quiz.png`, `stash.png`, `appearance.png`) whenever their content becomes wrong (renamed characters, new mascot art, changed flows or screens). Keep the same filenames so README links do not churn.

## Copy rules

- English-first with Hinglish flavour; keep product voice ("Padhai, but make it a roast").
- Never use em dashes (U+2014) in README or new docs. Use commas, colons or plain hyphens.
- Plain-text headings so GitHub anchors stay predictable. Never start a linked heading with an emoji.
- Real quotes only, and no volatile state (phase numbers, release dates or unverified counts) in prose.
- No license claim or license badge while the repo has no `LICENSE` file.
- Keep badges to a handful, and give every image specific alt text that describes the screen or artwork.

## Media rules

- README art lives in `docs/assets/readme/` and stays under 1 MB per file. Never put README art in `public/`.
- Use relative paths from the repo root; wrap images in their own `<a>` when a lightbox link helps.
- GitHub strips `<style>`, `<script>`, `<iframe>` and inline `<svg>`; do not use them in README. Repository-relative `<video>` is stripped too; use images or GIFs.
- Keep diagrams as custom dark/light `<picture>` PNGs in `docs/assets/readme/`. Avoid Mermaid in README: GitHub's interactive viewer adds a pan and zoom toolbar that covers wide diagrams on the right edge. Deep technical tables live in `docs/architecture.md` or `docs/operations.md`.
- `docs/assets/readme/social-preview.png` and `public/assets/og.png` are the same 1280x640 image. When you change it, update both and keep `index.html` `og:image` width and height in sync; `check:readme` verifies the real PNG size.
- README stays under 300 lines and 26 KB. Move deeper material into `docs/` and add a row to the Docs table when you add a doc.
