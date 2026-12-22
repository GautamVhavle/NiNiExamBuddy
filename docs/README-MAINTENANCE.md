# Keeping the README in sync

`README.md` is the front door, not a frozen poster. It should change in the same commit as any app change that makes it wrong. This page maps each README section to its source of truth and explains how to refresh the visual assets.

## Section map

| README section | Source of truth | What must change when the source changes |
| --- | --- | --- |
| Hero banner | `docs/assets/readme/hero-light.png`, `hero-dark.png`; sprite grids in `src/lib/nini-cat/` and `src/lib/pixel-buddies/` | Regenerate both banners if the mascot, wordmark, tagline or brand palette changes |
| Badges and link row | `https://niniexambuddy.vercel.app`, `package.json` majors | Update stack badge when React or AI SDK majors move |
| Intro and quote | `docs/copy-deck.md`, `shared/personas.ts`, real live replies | Keep the product pitch and real quote current |
| See it in action | `docs/assets/readme/chat.png`, `characters.png`, `quiz.png`, `stash.png`, `appearance.png` | Retake screenshots when those screens change visibly |
| Try these questions | `src/features/**`, `docs/copy-deck.md`, `shared/limits.ts` | Refresh example prompts when capabilities, counts or copy change |
| What you get | `src/features/**`, `shared/limits.ts`, `src/app/theme.ts`, `src/features/shell/ShortcutsList.tsx` | Update the feature table and theme list when features, themes or shortcuts change |
| FAQ | `docs/operations.md`, `src/features/auth/**`, `shared/limits.ts`, privacy and storage docs | Keep answers truthful when auth, storage, providers or limits change |
| Learning loop diagram | `docs/architecture.md`, `src/features/study/**`, `docs/assets/readme/loop-light.png`, `loop-dark.png` | Regenerate both loop diagrams when the learn, stamp, remember, quiz and mastery cycle changes |
| Meet the cast | `shared/personas.ts` and `docs/pixel-characters.md` | Run `npm run sync:readme`; refresh `docs/assets/readme/crew.png` when names or sprites change |
| How it works | `docs/architecture.md`, `server/ai/models.ts`, `shared/tiers.ts`, `docs/assets/readme/flow-light.png`, `flow-dark.png` | Regenerate both flow diagrams and update the bullets when the system shape changes |
| Built with | `package.json` | Run `npm run sync:readme`; update the row labels in `scripts/readme.ts` if a package is added or replaced |
| Run it locally | `package.json`, `.env.example`, `docs/operations.md` | Keep the three commands working and matching the operations doc |
| Docs table | `docs/*.md`, `PLAN.md` | Add or rename a row when a doc moves |
| Working on this repo | `docs/repository-guide.md`, `.github/copilot-instructions.md` | Update the verification steps with the repo rules |
| Credits and License | Git author, font licences, project art provenance | Update if a license file is added or credits change |

## Freshness tools

- `npm run check:readme` runs `scripts/readme.ts --check`. It verifies:
  - every relative link, image, `<img src>`, `<source srcset>` and `<a href>` points to a real file;
  - every in-page `#anchor` matches a README heading (GitHub slug rules);
  - markdown images and HTML `<img>` tags have alt text;
  - `AUTO:cast` and `AUTO:stack` blocks match `shared/personas.ts` and `package.json`;
  - every theme label from `src/app/theme.ts` is mentioned;
  - `index.html` `og:image` metadata and live URL match `public/assets/og.png` (including its real PNG dimensions);
  - every variable in `.env.example` is documented in `docs/operations.md`;
  - no em dashes, no `<style>`, `<script>` or `<iframe>`, no `TODO` or `TBD`, no license claim without a `LICENSE` file;
  - every file in `docs/assets/readme/` is under 1 MB, and `README.md` stays within 300 lines and 26 KB.
- `npm run sync:readme` runs `scripts/readme.ts --write`. It rewrites the cast table and stack table between their `AUTO` markers. Commit the result with the change that caused it.
- Use `check:readme` in the same pass as `npm run typecheck && npm run lint && npm run build` for any change that touches README, art or the features it describes.

## Refreshing artwork

All README art is original and lives in `docs/assets/readme/` (never in `public/`, which ships with the app):

| File | Size | How it is made |
| --- | --- | --- |
| `hero-light.png`, `hero-dark.png` | 1640x600 | Ruled-paper HTML/CSS composition using the app fonts (Bagel Fat One, Kalam, Figtree), the live pixel cat rasteriser from `src/lib/nini-cat` and Playwright capture with transparent corners |
| `crew.png` | 1600x332 | VectorCraft CLI sticky-note cards with the six pixel sprites and names |
| `loop-light.png`, `loop-dark.png` | 1640x600 | VectorCraft CLI ruled-paper learning-loop diagram with sticky cards and NiNi |
| `flow-light.png`, `flow-dark.png` | 1640x600 | Ruled-paper HTML/CSS architecture diagram with sticky cards, Auth0 login and JWT verification, live NiNi raster and Playwright capture |
| `social-preview.png` | 1280x640 | HTML/CSS social card built around the current `chat.png`, app fonts and live NiNi raster; the same file also powers `public/assets/og.png` and the `og:image` meta in `index.html` |
| `chat.png`, `characters.png`, `quiz.png`, `stash.png`, `appearance.png` | 1440 px wide | Screenshots from the current app using the sample learner profile; downscaled from a 2x capture |

When a character sprite, brand colour, tagline or theme list changes:

1. Update the source art in `src/lib/nini-cat/` or `src/lib/pixel-buddies/` first (see `docs/pixel-characters.md`).
2. Re-render the pixel sprite PNGs on transparent backgrounds at integer scale (nearest-neighbour, no smoothing).
3. Rebuild the hero, crew and both diagrams with the app fonts (Bagel Fat One, Kalam, Figtree) and keep the same filenames so README links do not churn.
4. Rebuild `social-preview.png`, copy it over `public/assets/og.png`, and keep `index.html` `og:image:width` and `og:image:height` in sync with the actual PNG (the check script fails if they drift).
5. Retake `chat.png`, `characters.png`, `quiz.png`, `stash.png` and `appearance.png` if the screens they show changed, downsample to 1440 px wide and keep each file under 1 MB.
6. Run `npm run sync:readme` and `npm run check:readme`.

GitHub's social preview image on the repository page is set manually: Settings › General › Social preview › upload `docs/assets/readme/social-preview.png` (1280x640, under 1 MB). GitHub's markdown renderer does not allow inline `<style>`, `<script>`, `<iframe>` or repository-relative `<video>`, so keep README media to PNG, SVG, GIF, WebP or JPEG. README diagrams are these custom PNGs on purpose: GitHub's interactive Mermaid viewer adds a pan and zoom toolbar that covers wide diagrams on the right edge.

## Editing rules

- Write in English with Hinglish flavour; keep product copy in the learner's voice ("Padhai, but make it a roast").
- Never use em dashes (character U+2014) in README or new docs; use commas, colons or plain hyphens.
- Use plain-text headings so GitHub anchors stay predictable, no emoji at the start of linked headings.
- Use relative links and images from the repo root; wrap images in their own `<a>` link when a lightbox makes sense.
- Keep badges to a handful (currently three) and never add a license badge without a `LICENSE` file.
- Do not put volatile state in prose (phase numbers, counts that are not auto-generated, release dates). Let `AUTO` blocks and docs carry those facts.
- Keep README under 300 lines. Deep tables (env vars, CSP, context budgets, asset replacement) live in `docs/`.
- When adding a new doc or instruction file, add it to the README Docs table and this map.
