# Pixel characters — how NiNi and friends are drawn, animated and shipped

A practical reference for authoring more pixel characters in NiNiExamBuddy:
what grid to draw on, how palettes stay legible in every theme, how the 60 fps
canvas engine works, and how to turn a character into avatars, logos and
browser-tab icons. Every sprite in this repo is **original art drawn for
NiNiExamBuddy** — use other apps only for interaction ideas, never copy their
pixel data.

## 1. The three character families

| Family | Grid | Files | Used for |
| --- | --- | --- | --- |
| **Hero character — NiNi the cat** | 40×40 logical, 26×26 face box at `(7, 7)` | `src/lib/nini-cat/` | App logo, chat avatars, empty states, quiz loading (`creating`), onboarding, error states, favicon/app icons |
| **Study buddies & personas** | 32×32 | `src/lib/pixel-buddies/` | Chatbox character picker dropdown, persona avatars, custom `pixel:<buddyId>` presets |
| **Cast-sheet draft — Sawaal** | 48×48 canvas, 40×40 paper-sheet art at `(4, 6)` | `src/lib/sawaal/` | Characters studio create invitation (`CharacterCreateCard`) and the kitchen-sink Brand showcase |

All three render on `<canvas>` with `image-rendering: pixelated`, a single shared
`requestAnimationFrame` ticker, the Web Animations spring models in
`src/lib/motion.ts`, and a static-frame fallback when reduced motion is on.

## 2. Drawing on the grid

1. **Pick a logical grid and never leave it.** NiNi is 40×40 with a 2 px+ empty
   margin so head tilts and prop sprites have room. Characters in menus/avatars
   read best when the head fills ~60–70 % of the grid.
2. **One character per cell, one flat colour per cell.** No gradients, no
   anti-aliasing, no partial alpha in the base mask. Use characters as palette
   keys (`. = transparent`), and keep a legend next to the rows:
   - NiNi: `o` outline, `f` fur, `d` dark stripe, `c` cream muzzle, `p` inner
     ear, `b` blush, `n` nose, `s` whisker.
   - Expressions reuse keys: `e` eye ink, `h` white shine (heart/gold in special
     eyes), `i` iris, `m` mouth, `t` tongue, `w` white.
3. **Outline every silhouette shape** with a dark outline key so the character
   stays readable on paper, dark and coloured theme backgrounds. A 1-cell
   outline everywhere is what makes 16 px icons still look like the character.
4. **Draw expressions as overlays, not new bases.** The base mask is painted
   once, then eyes, brows, nose and mouth are stamped on top in local face
   coordinates (`mask.ts`: `EYE_SHAPES`, `MOUTH_SHAPES`, `BROW_SHAPES`). That
   keeps every mood on-model and small to author.
5. **Design eyes as 5×6 boxes** (shock uses 6×6) so blinking, gaze shifts and
   eye swaps line up. A 2×2/2×3 bright shine block plus a lower iris row gives
   the face its life.
6. **Use two or three fur tones** — base, one darker stripe/shade, one lighter
   highlight — and keep the muzzle/cheeks cream so the mouth reads.
7. **Test at four sizes before committing:** 16 px (favicon), 32–44 px
   (avatars), 64 px (chat), 128–160 px (hero showcase). If it doesn't read at
   32 px, simplify the face, not the palette.

## 3. Colours that survive every theme

The app ships six themes (`src/styles/themes.css`) — three light, three dark —
toggled by the `.dark` class on `<html>`. Characters never use raw hex at the
call site; they read a palette object keyed like `CatPalette`
(`src/lib/nini-cat/types.ts`):

- `palette.ts` holds one **light** and one **dark** palette, and
  `subscribeCatTheme(listener)` observes `<html class/data-theme>` so every
  live canvas repaints the moment the theme flips.
- **Light palette:** dark plum outline (`#3A2233`), plum-brown whiskers/mouth,
  white shine, amber iris.
- **Dark palette:** deeper outline (`#22122A`), **cream whiskers** and cream
  bubble strokes (`#FFEBD0`) so they pop on rave/chalkboard/diwali
  backgrounds, slightly brighter fur and blush.
- Keep the **same hue family** across both palettes (NiNi stays a ginger cat) so
  she is recognisably the same character in every theme.
- Check contrast of outline vs background and whiskers vs background on all six
  theme backgrounds, not just black and white.
- Sprites (fish, yarn, butterfly, pencil, hearts, bubbles) live in
  `items.ts` under `ITEM_COLORS`; only `s` is injected from the palette at
  paint time. Keep prop outlines dark and prop fills saturated so they stand
  out over both fur and background.

## 4. Motion and interaction

All of it lives in `src/lib/nini-cat/engine.ts` (`createNiniCat`), wrapped by
`NiniCat.tsx`:

- **One ticker for every canvas on the page.** A module-level `Set` of active
  controllers is pumped by a single `requestAnimationFrame`; each frame is
  delta-time clamped (`≤ 48 ms`) and skipped when `IntersectionObserver`
  reports the canvas offscreen.
- **Springs, not linear tweens:** hop `(stiffness 205, damping 10.5)`, squash
  `(330, 15)`, horizontal slide `(240, 12)`. Squash-and-stretch is anchored at
  the bottom of the grid so the cat feels like it has weight.
- **Idle is alive:** ~4 s breathing cycle (scale + 1-cell vertical drift, a
  per-instance phase and a light second harmonic so characters never move in
  sync), blinks every 2.3–6.2 s with mood-scaled cadence and about a 20% chance
  of a quick double blink, and a random fidget every 3–7 s in calm moods (ear
  flick, head tilt, tiny hop, double blink, quick glance or a soft sigh). When
  the pointer is idle or absent for 1.5 s (always on touch, where fine pointers
  are ignored) she looks around on her own: short glances with a hold, then
  back to centre.
- **Cursor tracking:** one shared `pointermove` listener (fine pointers only)
  maps the pointer into each canvas rect, reaches `max(230 px, 1.2 × width)`
  and clamps gaze to `±2 / ±1` cells with exponential smoothing — everywhere
  on screen, never gated by distance. Eyes lead and the head follows: gaze
  smooths at `11` while the shear and `xShift` trail at `5.5`, so the tilt
  arrives a beat after a fresh glance; the head still shears by ±1 row at the
  top, shifted by an integer `xShift` so columns never tear. Pixel buddies use
  the same always-track rule (`lookFromGaze` ±1 px), lead with their eyes and
  lean plus skew their body after the pointer in every awake mood; their
  `compactEyes` sprites (Sharma Ji Ka Beta, Dadi Maa) slide their 2×2 pupils
  inside the 3×3 glasses lenses on both axes so every built-in character
  follows the pointer.
- **Moods** (`CAT_MOODS`) are data: a base face (eyes, mouth, brows), a pose
  (shear, shift, ear twitch), ambient behaviour (thinking/creating bubbles,
  creating pencil scribble, sleepy `z`, sad tear, smug sparks, shocked
  exclamation), smoothed entries (droop eases in and out, curious perks an ear
  and hops, thinking tilts, smug settles, peek leans) and a transition jolt
  when entering. Current set: `idle`, `curious`, `thinking`, `creating`,
  `celebrating`, `smug`, `shocked`, `sleepy`, `sad`, `peek`.
- **Tricks** (`CAT_TRICKS`): scripted timelines with beat flags and spawned
  props — `hearts`, `fish` (fly → hover → chomp → crumbs), `yarn`
  (drop → bounce → paw swat), `butterfly` (orbit → land on ear → fly off),
  `blep`, `yawn`, `sneeze`, `laser` (Lissajous dot → pounce), `paw` (rise and
  wave), `star` (orbiting sparks). Every trick starts with a quick ear perk.
  `trick()` with no argument draws from a shuffled deck that never repeats the
  same trick twice in a row.
- **Pixel buddies & personas** (`src/lib/pixel-buddies/engine.ts`) share the
  same motion model on their 32×32 grid: idle glances and fidgets (tiny hop,
  weight shift, nod, double blink, glance, plus mood-specific sway for
  thinking, pump for working and a sniffle for sad), mood-scaled blinking,
  eased droop, a breath/bob phase per instance, cursor lean and head skew
  (eyes lead, body follows), a small acknowledgement on mood change (`curious`
  hops, `thinking` sways, `working` pumps) and heart eyes for the middle of
  every `poke` reaction.
- **Tappable props:** `interact(clientX, clientY)` hit-tests active prop
  bounding boxes (fish, yarn, butterfly, laser, paw) — poking a prop makes it
  react (sparks, hop, velocity kick) and returns that trick; clicking anywhere
  else starts the next trick.
- **Reduced motion:** `useMotionPrefs().reduced` switches the controller to a
  single static frame (no ticker); `trick()` swaps the static expression for
  1.4 s instead of animating. Theme and mood changes still repaint.
- **DPR & scaling:** the canvas backing store is sized to
  `clientWidth × devicePixelRatio` and the 40×40 logical buffer is blitted with
  `imageSmoothingEnabled = false`. No layout thrash per frame — sizes are read
  on resize only.

## 5. Adding another hero character

Copy the shape of `src/lib/nini-cat/`:

1. `types.ts` — moods, tricks, face/pose/palette types, controller interface.
2. `palette.ts` — light/dark palettes + shared theme subscription (reuse
   `subscribeCatTheme` if you put palettes in the same module).
3. `mask.ts` — the base mask rows + expression overlays + `paintXxxFace(sink,
   palette, face, pose)` writing into the 40×40 `PixelSink`. Pure and
   DOM-free, which is what lets icon scripts and previews reuse it.
4. `items.ts` — prop sprites, bubbles, paw/hand sprites.
5. `engine.ts` — `createXxx(options)` returning `setMood / setTrack /
   setReduced / trick / interact / destroy`; reuse the shared ticker, pointer
   binder, springs and dpr helper from `engine.ts` (or lift them into a shared
   module if a third character appears).
6. `src/components/brand/XxxChar.tsx` — a `forwardRef` canvas wrapper with
   `mood`, `track`, `onTrick` and an imperative `trick(kind?)`/`interact(x,y)`
   handle, mounted once and synced through effects.
7. Wrap it in a brand component (like `Mascot`) that handles the paper chip,
   sizes, `interactive` button semantics, focus ring (`inset-ring-2
   inset-ring-ring`, since the chip is `overflow-hidden`), and
   `haptic('tap')`.
8. Register the showcase in `src/features/dev/NiniCatShowcase.tsx` (or a
   sibling) inside `/dev/kitchen-sink` so every mood and trick is one click
   away, and add copy keys under `src/copy/index.ts` in Hinglish.

## 6. Sawaal — the not-yet-designed draft

Sawaal is the faceless paper-sheet character on the **Naya character, tera
style** create invitation in the Characters studio. It holds the cast's empty
seat: not yet designed, with no name, soul or teaching style of its own, so its
face is one bold pixel question mark flanked by the same shine-and-iris pixel
eyes as NiNi and the other characters.

- **Name:** Sawaal ("question").
- **Tagline:** `Naam, soul, style — filhaal sab ?`
- **Soul:** the cast's empty seat and every new character's first question. It
  waits on the create invitation, curious about who will be written next, and
  happily hands the seat over when the learner saves their own character.
- **Style:** blank-slate mirror, whatever the learner gives it is what it
  becomes. Catchphrases: `Naam, soul, style — sab tere control mein.`,
  `Pehla sawaal: mera pehla draft kaunsa hoga?`, `Main abhi adhoora hoon. Poora
  kar de na?`
- **Look:** a cream notebook-sheet ghost (`SAWAAL_MASK`) with an ink outline,
  a folded highlighter-yellow and eraser-pink dog-ear, two pale blue ruled
  lines, a wavy torn hem and four blush pixels. The face is a 10×14 ink `?`
  with a highlighter glint on its dot, plus 5×6 eyes (6×6 wide) with a white
  shine block and an indigo lower iris.
- **Files:** `src/lib/sawaal/{types,palette,mask,engine}.ts`,
  `src/components/brand/Sawaal.tsx` (`SawaalChar` canvas wrapper and the framed
  `Sawaal` avatar) and `src/features/dev/SawaalShowcase.tsx`.
- **Motion:** shared 60 fps ticker; breathing bob, cursor-following eyes and
  paper lean, blink and double blink, a periodic dot boing and `?` wiggle
  (`dotSpring` and `questionSpring`), fidgets, seven moods (`idle`, `curious`,
  `thinking`, `celebrating`, `shocked`, `sleepy`, `sad`) and eight reactions
  (`poke`, `hop`, `wobble`, `nod`, `shake`, `dizzy`, `celebrate`, `blink`).
  Poke pops hearts, sparks and tiny yellow `?` glyphs above the fold, five
  quick pokes make it dizzy with orbiting sparks, sleepy floats Zzz, sad drops
  a tear and shocked shows a pink `!` above the fold. Reduced motion renders
  one static frame and still repaints on mood and theme changes.
- **Used by:** `CharacterCreateCard` (`Sawaal mood="curious" size="xl"`,
  decorative) and the kitchen-sink **Brand** section.

## 7. Icons and browser-tab art

`scripts/build-nini-icons.mjs` regenerates all static icons from a 36×36 crop
of NiNi (dark palette, idle face) on a deep indigo tile (`#2A2350`, edge
`#463D7C`):

- `public/favicon.svg` — rounded tile + one `<rect>` per horizontal pixel run,
  `shape-rendering="crispEdges"`, viewBox `0 0 36 36`.
- `public/assets/apple-touch-icon.png` — 180×180, full-bleed tile (iOS applies
  its own corner mask), cells exactly 5 px.
- `public/assets/icon-512.png` — 512×512, rounded tile with transparent corners,
  14 px cells with a 4 px offset so every cell stays an integer square.

The script is pure Node (`node:zlib` + a tiny PNG/CRC32 encoder, no image
dependencies): `node scripts/build-nini-icons.mjs`. If you design a new hero,
change `ICON_ROWS`/`CAT_COLORS`/tile colours and rerun it, then check the icon
at 16, 32, 48 and 64 px downscaled from the vector — not just full size.

## 8. Showcase and verification checklist

- `/dev/kitchen-sink` → **Brand** shows the big tappable NiNi, all mood buttons,
  all trick buttons, the logo, and the avatar size row; the Sawaal Brand
  showcase shows its big tappable sheet, every mood, every reaction and the
  four avatar sizes.
- Real surfaces: sidebar logo + collapsed logo, chatbox character picker rows
  and chip, empty state, assistant turn avatar while thinking, onboarding, quiz
  loading (`creating`), quiz error (`shocked`), Characters
  studio cards/preview.
- Test in **light and dark** themes (Rough Copy, Bubblegum, Mango Lassi, Raat 2
  Baje, Chalk Duster, Diwali Dhamaka): palette flips, whiskers and bubbles stay
  visible, no muddy outline.
- Test on phones (~390×844) and desktop: hit targets ≥ 44 px, no horizontal
  overflow, logo still fits the collapsed sidebar rail.
- Keyboard: interactive logos/avatars are real `<button>`s with Hinglish
  `aria-label`s and a visible focus ring. Inside dropdown triggers/menu items
  and pickers keep the character **non-interactive** (no nested buttons).
- Reduced motion: static frame, tricks swap expression, no ticker running.
- Tabs hidden / canvas scrolled offscreen: ticker pauses or stops.
- Finish with `npm run typecheck && npm run lint && npm run build` and a quick
  look at the rendered frames (including a slow-motion check of one trick).

## 9. Stage art (onboarding study stages)

The onboarding stage step (`src/features/soul/onboarding/steps/StageStep.tsx`)
and Settings › Tu use twelve small pixel objects instead of emojis, one per
`StudyStage`:

| Stage | Object | Stage | Object |
| --- | --- | --- | --- |
| `class-6-8` | school bag | `neet` | heart with medical cross |
| `class-9-10` | notebook | `college` | graduation cap |
| `class-11-12-science` | microscope | `govt-exams` | government building |
| `class-11-12-commerce` | bar chart | `other-exam` | bullseye target |
| `class-11-12-arts` | paint palette and brush | `working` | briefcase |
| `jee` | rocket | `curious` | sparkles |

- **Files:** `src/lib/stage-art/sprites.ts` (masks + palettes, 16×16, `.` is
  transparent), `src/lib/stage-art/types.ts`, and
  `src/components/brand/StageArt.tsx`.
- **Rendering:** `StageArt` turns each colour's cells into horizontal runs and
  emits a few `<path>` elements in one crisp-edge SVG (`shape-rendering:
  crispEdges`). It is decorative (`aria-hidden`) because the option label next
  to it carries the meaning. Use **32 px** in cards and chips so every cell is
  an exact 2 px square; 16, 32, 48 and 64 px are safe sizes.
- **Style:** same rules as the pixel buddies: 1-cell outline (`#161A33`), one
  flat colour per cell, a light highlight and a dark shade per material, and
  saturated fills that stay readable on the dark theme cards. No theme
  switching is needed; the icons are static art so the live characters remain
  the animated heroes.
- **Adding or swapping an object:** keep the palette keys local to the sprite
  (letters are not shared across sprites), validate every row is 16 characters
  and every key exists in the palette, then check the result at 32 px on light
  and dark cards. The stage step is visible in `/dev/kitchen-sink` (embedded
  onboarding) or by walking `/welcome` to step 2; Settings › Tu shows the same
  art in the stage chips.

## 10. Licensing & etiquette

All masks, palettes, prop sprites and animations in `src/lib/nini-cat/`,
`src/lib/pixel-buddies/`, `src/lib/sawaal/` and `src/lib/stage-art/` are original work for this
project. Study other products for *patterns* (cursor following, prop
interactions, pack opening), but never copy sprites, character names, or code
from third-party sites or repositories. When in doubt, draw it on the grid
yourself.
