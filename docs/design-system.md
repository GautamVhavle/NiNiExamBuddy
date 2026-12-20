# Design System Guide — "Rough Copy"

Authoritative "how" for everything under `src/**`. `PLAN.md` §3 defines the direction and theme palettes; this file defines how to build UI that stays consistent, fluid and unbreakable. If a rule here conflicts with a component's default, this file wins.

## 1. The feel in one paragraph

Opening NiNiExamBuddy should feel like flipping open your favourite rough copy at 11 pm with a friend who's funnier than you. Chrome (sidebar, headers, settings) is calm, clean and quiet. The **page** — the chat sheet, sticky notes, highlighters, stamps, report cards — is where the personality lives. Every action answers back instantly with a small, physical response (a press, a slap, a swipe of ink). Learning progress is always visible and always celebrated, never guilt-tripped.

## 2. Tokens (single source: `src/styles/themes.css` + `src/lib/motion.ts`)

The app starts in the light **Rough Copy** theme; the OS dark preference is only followed after the learner explicitly selects **System** in Settings › Look & feel.

Components use **only** tokens — never raw hex, never ad-hoc pixel values outside the scale.

| Group | Tokens |
| --- | --- |
| Colour | shadcn set (`background foreground card popover primary secondary muted accent destructive border input ring sidebar-*`) + `paper rule margin hl-1 hl-2 hl-3 sticky ink-shadow success warning` |
| Type | `font-display` (Bagel Fat One) · `font-sans` (Figtree) · `font-hand` (Kalam) · `font-mono` (JetBrains Mono) |
| Type scale | `text-xs 12` · `sm 14` · `base 16` · `lg 18` · `xl 20` · `2xl 24` · display `3xl 30 / 4xl 36 / 5xl 48`. Message body 16/1.65 (`fontScale` sm 15, lg 18). Inputs ≥ 16 px always. |
| Spacing | Tailwind 4-pt scale only (`1 2 3 4 5 6 8 10 12 16`). |
| Radius | `--radius: 0.875rem` (cards, inputs, sheets) · `rounded-md` chips · sticky notes `rounded-[6px]` · stamps `rounded-full`. |
| Borders | Chrome: 1 px `border-border`. Playful paper objects (sticky notes, stamps, quiz options, report card): 2 px `border-foreground/80`. |
| Shadows | `shadow-ink` = `3px 3px 0 var(--ink-shadow)` (playful objects only) · `shadow-soft` (popovers/sheets) · nothing else. |
| Z-index | `z-base 0` · `z-header 20` · `z-composer 30` · `z-nudge 40` · `z-overlay 50` (sheet/drawer) · `z-dialog 60` · `z-toast 70` · `z-confetti 80`. Define in `@theme`; never use arbitrary z values. |
| Breakpoints | phone < 640 · tablet 640–1023 · desktop ≥ 1024 · wide ≥ 1440. Use container queries (`@container`) inside messages and cards. |
| Widths | Message column: `wide` 920 px (default), `focused` 720 px (opt-in setting). Composer matches column. Settings/library content max 760 px. |

## 3. Motion system (`src/lib/motion.ts`)

```ts
export const duration = { instant: 0.09, fast: 0.15, base: 0.22, slow: 0.36 } as const
export const ease = { out: [0.22, 1, 0.36, 1], inOut: [0.65, 0, 0.35, 1] } as const
export const spring = {
  snappy: { type: 'spring', stiffness: 520, damping: 34 },   // buttons, chips, toggles
  bouncy: { type: 'spring', stiffness: 420, damping: 18 },   // sticky-note slap, stamps, rewards
  gentle: { type: 'spring', stiffness: 220, damping: 28 },   // sheets, layout shifts
} as const
export const presets = { enterUp, pop, slap, stampPress, shake, listItem, fadeSwap }  // Motion `variants`
export function useMotionPrefs(): { reduced: boolean; haptics: boolean }            // OS + settings.motion
export function haptic(kind: 'tap' | 'success' | 'error'): void                     // navigator.vibrate 8 / [10,40,10] / 30; no-op if unsupported or off
```

Rules:
1. Animate only `transform`, `opacity`, `clip-path`, `background-size`. Never width/height/top/left (use `layout` animations instead).
2. Enter ≤ 360 ms; exit ≈ 70% of enter; everything interruptible (springs or Motion's default interruption).
3. App root wraps `MotionConfig reducedMotion={reduced ? 'always' : 'user'}`. Reduced = fades only, no movement, no confetti, no shake.
4. Animate the **turn container** once, never per streamed token. Streamed text appears without per-character animation (Streamdown handles incremental rendering).
5. Stagger ≤ 40 ms per item, max 6 items; the rest appear together.
6. `AnimatePresence` for everything that mounts/unmounts in place (chips, nudges, attachment chips, toasts). `LayoutGroup` + `layout` for lists that reorder (sidebar threads, memory list).
7. Route changes: a 150 ms opacity cross-fade on the shell `<main>` (Web Animations API, `duration.fast` / `ease.out`), disabled under reduced motion. Do not use the browser View Transitions API or React Router's `viewTransition` prop on the shell: capturing `<main>` on every tab switch can stall or skip navigations.
8. Nothing loops forever except the thinking shimmer and the active streak flame (which stops after 3 cycles).

### Signature moments (build these exactly; they're the "addictive" layer)

| Moment | Motion |
| --- | --- |
| Send message | Sticky note `slap`: from scale 1.06, rotate −2°, y 8 → rest with `bouncy`; `haptic('tap')` |
| NiNi thinking | Reasoning line shimmer; thinking row drops its margin avatar, streaming avatars stay idle (no clipped thought bubble) |
| Bold term streams in | Highlighter swipe: `background-size 0% → 100%` 350 ms `ease.out`, once per element |
| Reply finishes | Feedback stamps `pop` in, stagger 40 ms |
| Stamp pressed | `stampPress` (scale 1.12 → 1 with `bouncy`, rotate −4°), ink-splat SVG fades out 300 ms, `haptic('success')` |
| Memory saved | "🧠 Yaad rakh liya" chip slides up + fades, auto-collapses after 4 s |
| Title generated | Sidebar title cross-fades from shimmer to text |
| Quiz correct | Option turns `hl-3`, small confetti burst from the option, mascot `smug`, +points counter ticks up |
| Quiz wrong | `shake` ±6 px 300 ms, option turns `hl-2`, roast line types in, `haptic('error')` |
| Points earned | Header points chip counts up (spring on number), flame bumps when streak increments |
| Level up | Full-width paper banner drops in with the new rank stamp, confetti, dismiss on tap |
| Idle nudge | NiNi peeks from composer edge (`peek`), speech sticky note pops |
| Logo / avatar tap | NiNi plays a new trick each click: hearts, fish, yarn swat, butterfly, blep, yawn, sneeze, laser pounce, paw wave or star eyes; clicking a trick prop pokes it (fish → crumbs, yarn → bounce, butterfly flies off) |
| Quiz generating | NiNi in `creating` mood, pencil scribbling beside the rotating loading lines |
| Theme switch | NiNi's palette flips light ↔ dark with the document theme (whiskers, outline, bubbles and shading all swap) |
| Share card opens | Dialog/Drawer shows the paper-shaped loading skeleton, then the 1080x1350 PNG enters on `presets.enterUp` / `spring.gentle` (reduced: fade only); no confetti or haptic inside the dialog |

## 4. Layout primitives (build once in Phase 2, use everywhere)

| Component | Purpose |
| --- | --- |
| `AppFrame` | Sidebar + main region; `h-dvh`, safe-area padding, owns z-layers |
| `PageShell` | Every non-chat route: sticky header (back button on phones, title, actions) + scroll body + centred max-width content. Settings, Library, Characters, Progress all use it — never a bespoke page layout. |
| `PageSection` | Heading (Kalam eyebrow + Figtree title) + description + body; consistent vertical rhythm (`space-y-6` between sections) |
| `SettingRow` | Label + Hinglish helper text left, control right; stacks on phones; whole row is the hit target for toggles |
| `RuledSheet`, `StickyNote`, `Stamp`, `Highlight`, `Mascot`, `NiniCat`, `Logo`, `PixelBuddy`, `PixelGlyph` | Brand objects (Phase 2). **NiNi** is the hero pixel cat (`src/lib/nini-cat/`, 40×40 logical grid): a single 60 fps canvas engine with breathing, blinking (double blinks too), ear twitches, idle glances and fidgets, cursor-following gaze and a lagging head tilt, 10 moods (`idle`/`curious`/`thinking`/`creating`/`celebrating`/`smug`/`shocked`/`sleepy`/`sad`/`peek`) and 10 click tricks with clickable props (fish, yarn, butterfly, laser dot, paw, stars…). `NiniCat` is the canvas wrapper (`mood`, `track`, `trick(kind)` / `interact(x, y)` ref handle, `onTrick`); `Mascot` renders it in a paper chip (`sm`, `default`, `lg`, `xl`; `interactive` turns the chip into a trick-triggering button; `decorative` hides it from a11y); `Logo` is a button wrapping NiNi's live idle face + wordmark, and every click plays a different trick. Light/dark cat palettes follow the app theme automatically. `PixelBuddy` is the interactive 60 fps pixel-character component (`src/lib/pixel-buddies/`): `body` (8 original study buddies + 5 built-in pixel personas), `mood` (`idle`/`curious`/`thinking`/`working`/`celebrating`/`sleeping`/`sad`), `track`, `roam`, `fluid`, `tappable`, and a `react(kind)` ref handle. Every pixel character (glasses sprites Sharma Ji Ka Beta and Dadi Maa included) turns its eyes toward the pointer anywhere on desktop, leans after it with a lagging body/head skew, glances and fidgets when the pointer rests and shows heart eyes when poked. `PixelGlyph` (`src/lib/pixel-glyphs/`) renders the two live 12×12 gamification glyphs: a flickering flame for streaks and a pulsing brain for Dimaag Points, with lit/idle palettes and a static frame under reduced motion. `PersonaAvatar` renders NiNi (hero cat, tappable when `interactive`), built-in personas and custom `pixel:<buddyId>` avatars with the same engine; the **chatbox character picker** (composer `PersonaPicker` / phone combined chip) lists every character with a live, cursor-tracking 44 px avatar. Demoed in `/dev/kitchen-sink`; respects reduced motion (static frame + pose swap). `StageArt` renders the 12 static 16×16 pixel objects for onboarding study stages (`src/lib/stage-art/`, 32 px SVG with crisp edges, same flat-outline style as the pixel buddies). How to draw more characters: [`docs/pixel-characters.md`](pixel-characters.md). |
| `EmptyState` | Illustration + headline + one primary action. Every list/route has one. |
| `ErrorState` | What happened + what to do + retry. Used by route error boundaries. |

## 5. Unbreakable-layout rules

1. Every flex/grid child containing text: `min-w-0`. Text that can be user-provided: `break-words [overflow-wrap:anywhere]`.
2. Code blocks, tables, KaTeX display math and mermaid diagrams sit in `max-w-full overflow-x-auto` wrappers with a subtle edge fade; the page itself never scrolls horizontally.
3. Images: `max-w-full h-auto object-contain`, explicit aspect ratio placeholders to avoid layout shift.
4. Titles and names: `truncate` with full text in a tooltip (desktop) or visible on the detail screen (phone).
5. No fixed heights on text containers. Composer textarea autosizes up to 40% of viewport height, then scrolls.
6. Fixed bottom UI (composer, quiz actions, sheets) includes `pb-[max(env(safe-area-inset-bottom),0.75rem)]`. Full height uses `dvh`, never `vh`.
7. Touch targets ≥ 44 × 44 px (pad icons up, don't enlarge glyphs). Spacing between adjacent targets ≥ 8 px.
8. No hover-only affordances: actions visible on touch (`@media (hover: none)`), revealed on hover on desktop.
9. Overlays: phone → bottom `Drawer` (vaul via shadcn) or full-screen route; desktop → `Sheet`/`Dialog`. Never a centred dialog taller than the viewport on phones.
10. Every route has an error boundary (`ErrorState` + "Ghar chal" link) so one broken component never white-screens the app.
11. Every async view has three explicit states: skeleton (same shape as content), empty, error.
12. Copy can be 40% longer than you expect (Hinglish runs long): buttons wrap to two lines gracefully or use shorter copy keys.

## 6. Component inventory (use these, don't hand-roll)

**The binding version is [`docs/ai-elements.md`](ai-elements.md)** (pattern map, recipes, brand skins as shadcn variants). Summary:

| Need | Use |
| --- | --- |
| Chat thread, turns, scroll anchoring | AI Elements Chat + Message + Message Scroller |
| How NiNi answered (thinking, notes, memories) | AI Elements Chain of Thought + Reasoning + Sources on `Trace` |
| `[S1]` citations | AI Elements Inline Citation (`HoverCard`) |
| Dimaag meter | AI Elements Context (`HoverCard` + `Progress`) |
| Thread events, rewind | AI Elements Checkpoint (`Marker`) |
| Code | shadcn Code Block (own Shiki highlighter) via Streamdown `components.code` |
| Prose rhythm | `typeset typeset-nini` |
| Loading text, edge fades | `shimmer`, `scroll-fade-*` utilities |
| List rows | `Item` |
| Assistant reasoning | AI Elements Reasoning on `Trace` |
| Composer with attachments | AI Elements Prompt Input (`InputGroup` + `Attachment`) |
| Level & character pickers | AI Elements Model Selector pattern (`DropdownMenu`) |
| Suggestion chips | AI Elements Suggestion |
| Sources / citations | AI Elements Sources |
| Onboarding & quiz questions | shadcn `Questionnaire` (restyled as paper cards) |
| Markdown | Streamdown + `@streamdown/math`, `@streamdown/mermaid`; fenced code → shadcn `CodeBlock` (no `@streamdown/code`) |
| Sidebar | shadcn `Sidebar` (17rem expanded, 60 px icon rail): quiet chrome on a plain sidebar surface (no ruled lines). Header: NiNi logo left with the collapse `SidebarTrigger` right, filled **Naya chat**, quiet **Chats dhoondh…** search row with the platform shortcut hint, then the tools nav (Mera Stash, collapsible Studio group with Mini games / Cheat sheets / Visuals / Flashcards, Characters, Progress). Body: `SidebarSection` groups, collapsible and remembered in `nini:sidebar` via `useSidebarPrefs`: **Dil ke kareeb** (pinned only, never repeated), **Folders** (collapsed folder rows: separate chevron button expands inline to pull that folder's chats out of Recent; folder name links to its workspace `/f/:id`; count pill; on desktop mouse a hover overlay holds `+` new chat and `⋯`; on touch both buttons stay visible with the count hidden; first 5 plus "Saare folders"), and flat **Recent** (every other chat, folder-colour dot, capped at 30 rows with a **Saari chats dekh ({count})** link to `/chats`). Rows are `.sidebar-row`: 44 px on touch, 36 px on desktop mouse. Each chat row has the shared `ThreadActionsMenu` (`⋯`: Naam badal inline via `ThreadRenameInput`, pin, move to folder, delete with undo) and fine-pointer rows are draggable onto `NotebookGroup` folder rows (`.sidebar-drop-target`, `.sidebar-drop-scale`) or the Recent header to file or unfile with undo. Footer: `SidebarProfile` (avatar + name + compact `PointsChip`, menu with an account header showing the signed-in Auth0 email, Settings, Shortcuts, intro, backup and **Log out**; sticky bottom on the phone sheet). Collapsed rail: logo, Naya chat, search, tools icons with a Studio dropdown, and the avatar; no folder icons and no in-rail expand button. Page headers (`AppHeader`, `PageShell`) only render their `SidebarTrigger` when the desktop sidebar is collapsed (with a styled `Sidebar khol` tooltip) or on phones; the expanded sidebar header keeps the single collapse button (tooltip `Sidebar band kar`), so only one toggle is visible per state. |
| Search | shadcn `Command` (⌘K), folders open `/f/:id` and the top 5 get a `{folder} mein naya chat` action |
| Overlays | `Sheet`, `Drawer`, `Dialog`, `Popover`, `Tooltip` |
| Forms | `Field`, `Input`, `Textarea`, `Slider`, `Switch`, `ToggleGroup`, `RadioGroup`, `Select` |
| Feedback | `sonner` toasts (bottom-centre on phones, bottom-right on desktop) |
| Progress | `Progress`, custom ring (SVG) for daily goal |
| Share card preview | `ShareCardDialog` (`src/components/experience/ShareCardDialog.tsx`): phone bottom `Drawer`, desktop `Dialog`; lazy-imports `renderShareCard` (`src/lib/share-card.ts`) for a 1080x1350 theme-token Rough Copy PNG with real pixel rasterisers (`paintCatFace` / `paintBuddy`); loading skeleton, ready preview from an object URL revoked on close, error retry; **Download kar** uses `downloadBlob` (`src/lib/download.ts`); **Share kar** shares files only when `navigator.canShare` allows, else copies `shareText` or shows the unsupported toast |
| Celebration confetti | `celebrate('win' or 'milestone', { reduced, origin? })` (`src/lib/celebrate.ts`): themed `canvas-confetti` burst, lazy chunk, one burst per event at `zIndex: 80`, skipped entirely when `reduced`; never haptics |
| Blob downloads | `downloadBlob(blob, filename)` (`src/lib/download.ts`): temporary object URL, anchor click, URL always revoked |

## 7. Screen specs

### Landing (`/`)
- Public, app-free route (no sidebar or shell) with its own `.landing` scope and `data-theme="rough-copy"` so it stays on the warm paper palette regardless of the saved app theme. A copy of the app lives at `/chat`; `/c/:threadId` remains a shared `ChatRoute` layout.
- Header: sticky floating paper bar with border and offset shadow, animated NiNi cat mark + `NiNi ExamBuddy` wordmark, scroll-spy nav capsule (`#kaise`, `#tools`, `#teachers`, `#faq`), **GitHub pe star do** star button, **Login** link and **Chat kholo** CTA. Below 1280 px the nav folds into an animated, scrollable dropdown menu with accent-dot links plus GitHub, Login and chat buttons and a short "Google ya email se ek baar login" note (Escape with focus return to the menu button, resize, link tap or an outside pointer closes it); under 1024 px the GitHub button collapses to a compact icon and under 360 px the wordmark shortens to `NiNi` so nothing clips.
- Hero: status pill (`Google ya email se login · Free · Tere device pe`), giant Figtree `clamp(42px, 7.8vw, 106px)` headline with inline tappable NiNi cat and highlighter swipe, primary CTA (`/welcome` when onboarding is pending, else `/chat`), **Tools dekho** anchor, mono hint (`Google ya email se free login · 60 second intro · Data tere device pe`); floating pixel sparkle, flower and squiggle doodles on wide screens; then a bright pixel day scene stage containing the live demo window with a pointer tilt (mouse only, max about 1 degree).
- Scenes: original inline pixel-art backdrops (`LandingScenes.tsx`) with slowly drifting pixel clouds. Each cloud loops a seamless left-to-right pass at its own speed (nearer big clouds cross in about 60 to 84 s, smaller distant ones in about 82 to 112 s) with negative animation delays so first paint matches the composed layout. The day scene has three clouds; the dusk scene has two, masked to soften while they cross the centred final CTA column, where the note and roster label carry a light text shadow. Reduced motion freezes clouds at their painted positions.
- Demo shell: mirrors the real app chrome inside the tilted frame — a `NiNi ExamBuddy` sidebar with the cat mark, **Naya chat** blue pill, `Padhai workspace` label, live dot, six icon-tile tabs (`Doubt`, `Quiz`, `Mini game`, `Cheat sheet`, `1-page visual`, `Flashcards`) with hints and a bottom live-demo note; a main header with live dot + panel title, **Shortcuts**, **Quiz le mera**, `7%` dimaag-meter chips (progressively revealed from `sm` to `xl`), a real **Chat** link to `/chat`, and a shared `role="tabpanel"` (`#landing-demo-panel`). Tabs support Arrow/Home/End keys; desktop gets a vertical rail, phones a horizontally scrollable tab strip with a tap hint. The demo context exposes `openTab(tab)` so bento CTAs select the tab, scroll the stage into view, focus the tab and pulse the frame outline.
- Demo tabs:
  - **Doubt**: app-style chat: NiNi persona header with online status, context chips (`Class 11 · Physics`, `Hinglish mode`), sticky user note with time, ruled paper reply sheet with red kicker, `NiNi Ladder` badge, highlighted prose, formula chip with copy button, mnemonic line and check-question reveal; real feedback stamps (`Samajh aa gaya 😎`, `Thoda simple karo 🥲`, `Bouncer gaya 💀`) with reply lines, `Aage kya?` suggestion chips, and a composer mock with attach/tools icons, persona + `M · Medium Masala` tier chips and send button.
  - **Quiz**: full-screen exam-centre mirror: exam header with graduation-cap tile, `NiNi Exam Centre`, paper meta, score pill and timer; hall ticket card (candidate, roll no, subject, paper, sawaal, time, marks, OMR sheet cells and tip); question card with `Sawaal x / 3` progress bar, concept tag, A–D options with letter circles and 1–4 number bubbles, wrong-pink/correct-green states, **Chit kholo** and **Aage badh** actions, footer hint and a Cheater Buddy dock whose message swaps in after a short stream-like delay, plus its own ask input.
  - **Mini game**: player dialog chrome (gamepad tile, `Mini game · Jugaadu Senior` kicker, title, `NiNi style` badge, close button), fraction pizza discs, equation chip, 2×2 options, hint strip and footer chips (**Kaise khelna hai**, **Changes maango**, **Download**, round pill).
  - **Cheat sheet**: paper sheet with red kicker, title, `Chit notes` badge and hook strip; three colour-topped chit cards with highlighted headings and tick buttons, formula chips, `Trap` and `Yaad rakh` cards, `Quick recall` strip and a live revised counter stamp.
  - **1-page visual**: viewer chrome (presentation tile, `1-page visual · NiNi style` kicker, title, **Download** chip, fullscreen button); tilted poster with its own `Newton ke 3 Laws` header strip, `One page · Bas itna` label, big-idea black bar, clickable law cards with glyphs and check marks, and trap strip.
  - **Flashcards**: flip-deck workspace with deck meta, a `1 / 3` pill, washi-taped 3D flip card (`Sawaal`/`Jawaab` faces, tags, hint), **Palat de**, **Phir se** and **Yaad hai** controls, progress dots, tap hint and a notice line.
- Sections below: statement (`<h2>` heading) with staggered scroll reveal; tools bento (Doubt 7/5, Quiz 5/7, Mini game, Cheat sheet + 1-page visual, and a full-width **Flashcards** flip card) with contextual interactive persona avatars (NiNi, Sharma Ji Ka Beta, Jugaadu Senior, Dadi Maa, Filmy Director), app-like previews (ruled sheets, stamps, progress bars, report card, player chrome) and full-width CTA bars that open the matching demo tab, plus pointer spotlight and hover lift; teachers on a dusk scene with paper card, six built-in personas and hover lift; yellow audience panel with a grid header, subtle pixel shapes and hover pills; three input modes whose scenes mirror the real composer (`NiNi` + `M · Medium Masala` tier chip, send button), photo scan (file name, OCR badge, solved pill) and Stash browser (peeking paper cards, folder breadcrumb with `›`, file meta, file row with `ready` badge) with no raw emoji; local-first privacy (`#privacy`) with truthful stat cards (`₹0` no paywall, `2` Google/email login routes, `1` device), Auth0 login row, honest context note, hover rows, an interactive NiNi in the panel header and a `Data ka rasta` diagram (`Tere browser mein` chips → `AI provider`, `Sirf request ke waqt`, `Wahan store nahi hota.`) inside the left card so both columns finish level; three steps with a Kota Wale Bhaiya tip card; an animated accordion FAQ (buttons with `aria-expanded` and `aria-controls`, motion height, rotating plus, rotating NiNi sticky note) whose signup and data answers describe Auth0 login and per-account local storage; dusk final CTA with an animated roster of all six interactive persona avatars and a slowly shifting sky; then a dark-ink night-desk footer (`.ld-footer-surface`) with brand logo and live NiNi chip, tagline, Google/email-login and per-account-data badges, GitHub star and creator pills, Product / Explore / Account link columns, copyright, local-first note and a "chai, thodi si neend" sign-off, plus pixel doodles and lemon focus rings. All scenes are original inline SVG pixel art (`LandingScenes.tsx`); the dusk moon is both baked into the scene at the safe-area right and exported as a standalone `DuskMoon` that the final CTA pins to its top-right corner so it never crops at any width; copy lives under `copy.landing`.
- Page interactions: spring scroll-progress bar at the top, back-to-top button after 760 px that hides while the final CTA or footer is in view (IntersectionObserver) and collapses to an icon-only button below `sm`, smooth anchor scrolling when motion is allowed, pointer spotlight on bento cards, button arrow nudge and sheen, card hover lifts; reduced motion disables tilt, sparks, smooth scrolling and transitions. The homepage hides the native scrollbar while keeping wheel, touch and keyboard scrolling.
- SEO and sharing: `index.html` carries canonical, robots, author, Open Graph and Twitter large-image metadata (copy mentions exam-centre quizzes, flashcards and streaks), plus hash-allowed JSON-LD (`WebSite`, `WebPage`, `WebApplication`, `BreadcrumbList`, `ItemList` of all six characters, `HowTo`, `Person`, `FAQPage`) that `vercel.json` CSP must allow. `public/assets/og.png` (same bytes as `docs/assets/readme/social-preview.png`) is a composed 1280x640 landing card; `public/robots.txt` (also disallows the private `/flashcards`, `/chats`, `/f/` and `/dev/` routes) and `public/sitemap.xml` cover the public home.
- Motion: hero stage enters once, sections reveal with `whileInView`, statement lines stagger in, FAQ panels animate height, `SparkBurst` marks solved quiz/game answers, drifting pixel clouds cross every sky scene. Check 320, 375, 390, 768, 1024 and 1440 px widths with no horizontal overflow; all interactive demo states, bento tab jumps, avatar pokes, FAQ panels, menu items, star/creator links and both CTA destinations stay keyboard reachable.
- Guests stay on the public page until they tap a CTA: **Login** opens `/login` directly, while the protected targets (`/welcome`, `/chat`) redirect to `/login` with the path kept in router state and login returns there. Signed-in visitors hitting `/login` or `/callback` land straight in the app.

### Login (`/login`, `/callback`)
- Public entry screen under the lazy `AuthLayout` (the Auth0 SDK never lands in the landing or entry chunks). Guests sent from a protected route arrive with the attempted path in router state; signed-in users hitting `/login` go straight to `/chat`.
- Layout: `min-h-dvh` `bg-background` page with a quiet top-left wordmark link to `/` (`Logo showMark={false}`); centred `max-w-md` column. An interactive `Mascot` (idle NiNi: breathing, pointer tracking, click tricks; 96 px on phones, 112 px on `sm`) peeks over the top edge of a `bg-paper` card (`rounded-[1.75rem]`, `border-2 border-foreground/80`, `shadow-ink`, `-mt-11`, `px-5 pt-16 pb-6 sm:px-7`); a **Ghar wapas** link sits below the card.
- Card: display headline `Copy kholne se pehle, ek chhota login` with `login` on a `Highlight colorIndex={1}` swipe; Kalam subtitle `Google se ek tap, ya email se. Tera data tere browser mein hi rahega.`; **Google se aage badho** (paper button with ink border and shadow, `GoogleIcon`, `h-11`); "ya email se" divider with hairline rules; email `Field` (`Input type="email"`, `inputMode="email"`, `autoComplete="email"`, `h-11`, ≥ 16 px text, inline `FieldError` for an invalid email, Kalam note that the password is entered on Auth0's secure page); `Button variant="stamp"` **Email se aage badho**; footer line `Pehli baar yahan? Naya account bana` (`screen_hint: 'signup'`).
- States: redirecting (button spinner + `Login khol rahe hain…`, controls disabled); error (`role="alert"` destructive-tinted strip with title, retry body and a retry action when Auth0 returns an error); `AuthLoading` full-screen (NiNi + `Copy khol rahe hain…` + spinner) while the SDK resolves `/callback` or the session; `AuthConfigMissing` (same paper aesthetic with `VITE_AUTH0_*` instructions) when build env is absent. Direct visits to `/callback` redirect to `/chat` when signed in or `/login` when not; an authenticated callback whose SDK redirect never fires falls back to `/chat` after 1.5 s instead of spinning forever.
- Callback (`/callback`): `AuthLoading` while the SDK exchanges the code; `onRedirectCallback` navigates to the sanitized `returnTo` (same-origin only, default `/chat`). A direct or failed visit lands on `/login` or the login error state.
- Motion: card `presets.enterUp` on mount; NiNi's canvas breathing and pointer tracking run continuously; `haptic('tap')` on sign-in buttons and `haptic('error')` on an invalid email; reduced motion keeps only fades. No extra looping decoration.
- Tokens only, so all six themes (light and dark) work unchanged. Checked at 360 px and 1440 px.

### Chat (`/chat`, `/c/:id`)
- Header: sidebar trigger (desktop: only when the sidebar is collapsed, with a `Sidebar khol` tooltip; phone: opens the sidebar sheet) · `{folder} /` link to `/f/:id` before the title when the chat lives in a folder (folder name capped to 18ch on phones) · title (tap to rename) · **Shortcuts** button (desktop only: opens the platform-tailored cheat sheet; `?` toggles it on desktop, while phones and tablets open it from the profile menu) · **Quiz le mera** · `⋯` (rename, move to notebook, export as Markdown, delete). No character chip here — character selection lives in the chatbox.
- Body: `RuledSheet` column; user turns are sticky notes on the right; assistant turns on the ruled page with the character's avatar in the red margin (phone: avatar above the turn, margin line stays). While waiting, the thinking row shows the sheet and rotating thinking label with an empty margin spacer (no character avatar); streaming reply avatars stay idle so the circular bubble never crops the character's thinking mood.
- Below the latest reply: feedback stamps → memory chip (if any) → suggestion chips (horizontal scroll on phones).
- Composer: attach (+) · textarea · desktop shows character + level chips inline; the character chip opens a dropdown of every character with a live animated avatar (breathing, blinking, cursor-tracking eyes) plus *Naya character bana*; phones collapse both pickers into one chip "NiNi · M" · send ↔ stop. Draft chats opened at `/chat?folder=<id>` show a tinted `{folder} mein save hoga` chip with a 44 px remove button (dismisses the folder for that draft without changing the URL), and their uploaded docs inherit that folder.
- Empty state: live interactive NiNi mascot on a pair of sticky notes, deterministic welcome headline and description personalised from the soul (name, stage, goal/focus, scary/strong subject, interest) with profile chips, a "Pichli chat continue kar" card for the last thread, and no starter suggestion cards. Follow-up suggestions only appear under an actual assistant reply.

### First run: "Pehle intro" (`/welcome`, full screen, outside the app shell)
- Concept: an *admission interview with NiNi*. She interviews the learner like a desi coaching-centre admission desk and fills a live **Admit card** field by field. When a soul already exists `/welcome` redirects to `/chat` (`onboarding-gate.ts`); `/chat` heals a stale `pending` flag from the saved soul.
- Layout: `h-dvh` root with a calm top bar (back icon, one pencil progress line, "Baad mein"), NiNi's stage (sticky-note bubble, `bg-sticky`, ink border, tail), the answer zone (`min-h-0 flex-1 overflow-y-auto`, `p-1` so focus rings are never clipped, max 560 px) and a sticky footer. Text inputs keep `min-h-11` at every viewport (the name field no longer collapses to 32 px on desktop). On desktop (1024 px and up) the Admit card sits as a sticky 300 px right column; phones and tablets (640 to 1023 px centred at 600 px) get a ribbon with the last two filled fields and **Card dekh**, which opens the full card in a bottom `Drawer`. Under 600 px viewport height the mascot shrinks to `lg`; under 420 px it hides and the bubble goes compact. The answer zone scrolls, never the page.
- One voice: the question is the `QuestionnaireTitle` inside the speech bubble (Figtree 600, size clamps 18 to 24 px with viewport height), typed word by word over `min(600 ms, 35 ms a word)` with the full text reserving height; a tap on the bubble or any key finishes it. The Kalam aside holds NiNi's sarcasm, then swaps to her reaction to the last answer (debounced 250 ms) or to a validation nudge. No card title, echoed sticky strip or helper paragraphs; only constraints that matter stay as `text-xs` lines, plus the privacy line on step 1.
- Nine steps, same `Soul` fields: 1 `name` (name input + "Tujhe kaise bulaun?" chips), 2 `stage` (12 cards, each with its 32 px pixel-art stage object from `StageArt`, 2 cols phone / 3 desktop), 3 `scary`, 4 `strong` (same subject list minus the other step's picks, custom "Jod de" row), 5 `interests`, 6 `style` (4 cards with a demo line), 7 `vibe` (Hinglish segmented control + roast slider 0 to 5 with an emoji thumb label and live sample), 8 `goal` (text + month, optional; the button reads **Skip kar** while both are empty), 9 `buddy` (persona carousel on phones, 3x2 grid on desktop). `scary` and `strong` are mutually exclusive; the `curious` stage keeps both optional.
- Validation: one error renders under its control group (`role="alert"`), chips stay neutral, NiNi's aside shows a short nudge and her mood flashes `shocked` for 1.2 s. Aage stays enabled. Number keys 1 to 9 pick single-choice options on desktop, Enter submits text inputs, Esc opens the skip confirm ("Intro chhod de?" with "Haan, baad mein" / "Nahi, karte hain", focus returns to the skip button and the safe choice is focused first). Auto-advance fires on pointer picks only, 350 ms after the tap, held to 1.5 s when NiNi has a reaction to show; never on keyboard picks.
- Motion: step panels slide with `AnimatePresence mode="popLayout"` (enter from `28 * dir` px on `spring.gentle`, exit to `-20 * dir` px in `duration.fast`); a transition lock released on exit complete prevents double advances. The bubble enters with `presets.slap`, NiNi plays one trick per first visit to a step once typing finishes, and the bubble wiggles once at roast level 5. Chips and cards press with `whileTap`, spring in a check, multi-select lists stagger with `presets.listItem`, custom chips pop in; the Admit card highlights a new value with a 350 ms highlighter swipe, cross-fades the buddy photo with a 2 degree tilt and slides ribbon tags up. Under reduced motion (OS or Settings) everything is a short opacity fade or static.
- Finale: on **Admit kar do** the button shows a spinner and "Form jama ho raha hai..." while `onDone` saves (mascot `creating`). Success scales the Admit card to centre (slides up on phones), slams an "ADMITTED" stamp (`spring.bouncy`, rotate -8 deg, `haptic('success')`, theme confetti, NiNi celebrating plus one trick) with "Admission pakka, {name}! Ab bhaagne ka option nahi hai." and **Chal padhte hain**; after 1.4 s (600 ms reduced) `onFinished` opens the welcome chat. A failed save stays on step 9 with an inline error, mascot `sad` and retry. The Settings rerun dialog plays a stamp-only 800 ms version. Unfinished progress resumes from `sessionStorage` key `nini:onboarding-draft` (validated on restore, page variant only, cleared on finish and skip).
- Ends with the character picker → personalised welcome reply streams in a new thread "{name} ki pehli mulaqat 👋". Stages cover school, college, exam prep (including a broad other-exam option), working professionals and a general no-focus option with optional subjects.
- Privacy line on the first screen: "Sab kuch sirf tere device pe save hota hai, tere account ke andar. Koi drama nahi."

### Settings (`/settings/:section?`)
- Desktop: 240 px left section nav + content (`PageShell`, max 760 px). Phone: section list → section page with back button (iOS-settings pattern).
- Changes save instantly with a tiny "Saved ✓" tick next to the row; no Save buttons except in the character editor.
- Danger actions live in a bordered "Khatra zone" at the bottom of Data & privacy.

### Characters studio (`/characters`, `/characters/:id`)
- Grid of character cards (avatar, name, tagline, roast meter, accent band). First card: **Apna character bana**.
- Built-in personas (Sharma Ji Ka Beta, Kota Wale Bhaiya, Dadi Maa, Jugaadu Senior, Filmy Director) use original pixel sprites; NiNi uses her hero pixel cat. All pixel sprites (including the glasses sprites) track the pointer with their eyes. Chat-message avatars are tappable: NiNi plays a trick, pixel personas poke.
- Editor: desktop two-pane (form left, live preview chat right); phone tabs *Banao* / *Test kar*. Sections: Basics · Soul · Teaching · Signature. Unsaved-changes guard. Custom avatar presets are the 8 original pixel study buddies (`pixel:<buddyId>`); uploaded images work, and legacy `/assets/personas/*` avatar paths resolve to their matching pixel sprite.

### Progress (`/progress`)
- Top: `DailyMissionsCard` (`Aaj ke 3 kaam`: ek doubt poochh, ek "Samajh aa gaya" stamp, ek sahi quiz jawab; green checks, `{done}/3 done` pill, and one +15 Dimaag Points bonus paid once per day by a `mission-complete` event). The bonus is paid by the serialized progress recorder when the third mission lands, and `claimDailyMissionBonus` repairs days completed before the feature shipped; mission events use a deterministic per-day id so two tabs cannot double-pay.
- Below: streak card with the live 40 px pixel flame (`active` when streak > 0) and seven day dots, daily goal ring with a 16 px pixel brain beside `Dimaag Points`, and the current rank stamp + bar to next rank.
- Sidebar `PointsChip`: compact pixel flame (streak) + pixel brain (Dimaag Points) with tabular numbers, 18 px glyphs; flame bumps on a streak increase, brain pulses when points grow, both muted when zero. Emoji are not used for gamification.
- `PixelGlyph` (`src/lib/pixel-glyphs/`, 12×12 sprites): 60 fps shared clock, offscreen pause, lit/idle palettes, static frame under reduced motion; also used in the progress guide (streak/mastery) and Settings › Padhai goals.
- `announceProgress` shows one toast per event, priority mission bonus → daily goal → first streak day, with `haptic('success')` on mission/day-goal completions.
- Mastery map: concepts grouped by subject as highlighter-coloured pills (shaky `hl-2`, learning `hl-1`, solid `hl-3`); tap → "Isko revise kar" (new chat with re-explain) or "Iska quiz".
- Quiz history list with report-card thumbnails showing the band's pixel character (Baadal sleeping, Chai, Tara celebrating or Sharma Ji Ka Beta).

### Saari chats (`/chats`)
- `PageShell` with title **Saari chats** and subtitle `{count} chats, sab tere device pe.` Toolbar: search input (120 ms debounce, matches titles), sort menu (Naya pehle, Purana pehle, Naam se; newest/oldest group into Aaj / Kal / Is hafte / Pehle, name sort is one flat list) and **Select kar** toggle.
- Folder filter chips (`role="group"`, 44 px on touch): Sab, Bina folder and one chip per folder with its colour dot (flattened tree order).
- Rows are `Item variant="outline"` list items showing pin or colour dot, title, folder tint chip, character name (`Character:` sr-only) and relative time; each row keeps the shared `ThreadActionsMenu` (`⋯`) with inline rename.
- Select mode turns rows into `aria-pressed` checkbox buttons with an accent tint when checked; a sticky floating bulk bar (`chats-bulk-bar`, above content) shows the count and **Folder mein bhej** (`MoveToFolderMenu`, with filter input past six folders, indented nested folders, **Folder se nikaal** and **Naya folder bana ke bhej** opening `NotebookDialog`), **Pin kar de** and **Uda de**. Bulk delete is one toast with one **Wapas** that restores every chat; bulk pin/move keep each chat's `updatedAt` so rows never jump.
- Empty states: no chats at all → `EmptyState` with **Naya chat** CTA; no results or empty filter → `EmptyState` with **Filters hata de**.

### Folder workspace (`/f/:folderId`)
- `PageShell` header: folder icon + name and a `⋯` menu with **Folder badal** (`NotebookDialog`), **Subfolder** (child create) and **Folder uda de** (`DeleteNotebookDialog`; after deletion lands on `/chats`, chats unfiled). Unknown or deleted ids show a not-found `EmptyState` with a **Saari chats** link.
- Body top row: parent breadcrumb link (`← {parent name}`, from `parentId`) and the primary **Is folder mein naya chat** CTA to `/chat?folder=<id>`.
- Tabs (`Tabs`, Base UI arrow-key navigation, `aria-label="Folder ke sections"`): **Chats**, **Files** and **Brief**.
  - Chats: **Subfolders** cards (icon, name, `{count} chats`) then the folder's chats newest first as `Item` rows (pin or folder-colour dot, title, character name, relative time, shared `ThreadActionsMenu`). Empty folder gets a sticky-note style hint (`copy.folders.empty`) with **Is folder mein naya chat** and **Files daal de** (switches to Files). Subfolders with no chats show `copy.folders.noChats`.
  - Files (`FolderFiles`): upload button + drop-in list of that folder's Stash docs (`DocCard`), using the shared `useDocUpload`, `DocUploadStatus`, `DocPreviewSheet`, `DeleteDocConfirm` (also used by Mera Stash) and the same chat/quiz/delete actions. Uploads save with `notebookId` set to the folder.
  - Brief: optional **Folder brief** textarea (≤ 600 chars, live counter, helper line, Save button disabled until edited). Saved with `setNotebookBrief`; NiNi follows it in every chat of that folder. The edit-folder `NotebookDialog` also carries the same Brief field in edit mode.
- Sidebar: folder name links here (`data-active` on the row), separate chevron toggles inline chats, `+` starts `/chat?folder=<id>`.

### Library — Mera Stash (`/library`)
- Drop zone + upload button; doc cards grouped by notebook (name, kind icon, pages, size, date); tap → `Sheet` with text preview, *Is pe chat kar*, *Iska quiz bana*, delete.

### Quiz (overlay)
- Phone bottom `Drawer` (full height), desktop right `Sheet` (480 px). One question per view; options as paper cards A–D; sticky action bar (Hint, Next).
- Report card and quiz history rank stamps render live pixel characters in a double-ring paper stamp: Backbencher `cloud` (sleeping), Average `chai`, Topper `tara` (celebrating), Sharma Ji Ka Beta his pixel persona. No static stamp SVGs.

### Exam centre (`/quiz`)
- Viewport-height exam sheet (`h-dvh`) with its own scroll region; paper sits in a `max-w-6xl` grid (hall ticket + card on `lg`) with bottom padding so the floating Cheater Buddy launcher never covers the footer. Cheater Buddy rests as a compact bottom-right launcher pill (ghost badge, title, chevron up) that takes no layout space while closed; opening it floats a 22rem panel from `sm` or a full-width card on phones over the paper without reflowing it, with an explicit **Band kar** close button (44 px) and `Esc` to close. The action row keeps Chit/Hint and Next on one row on phones and the footer flows with the paper.
- Cheater Buddy streams replies in character-safe chunks (about 0.6–1.5 s) with a blinking caret; reduced motion drops the full text at once. Send is disabled while streaming; opening the panel focuses its input on fine pointers and the panel itself on touch, closing returns focus to the launcher, and the header tagline shows `Bach gaya ×N` after hiding safely.
- Teacher patrol only runs while the panel is open: a learner who never opens Cheater Buddy (or uses chits) is never warned, caught or confiscated, and closing the panel while calm cancels the pending visit. `calm` → `warning` (4 s: a top-centre paper alert banner over the hall plus a destructive card with a draining bar and a focused `Chhupa le` button / `Esc`) → `watching` (closed in time: peeking teacher, scanning pupils, sweep and ribbon; the launcher returns closed with `Bach gaya ×N`, focusing it for keyboard users) or `caught` (teacher plus `PAKDE GAYE!` stamp; no shake under reduced motion) → 10 s confiscation slip with countdown, then the launcher returns closed. Overlays are pointer-events-none and `aria-hidden` with a separate live status; patrols pause while Chits or leave confirmation is open and while the tab is hidden. Quiz scoring is unchanged.

### Studio viewers (games, cheat sheets, visualisations, flashcards)
- Full-screen `Dialog` with the rough-copy header (close · kind tile · title + topic · actions). Every viewer renders the generated HTML through `ArtifactSurface` → `ArtifactFrame` (sandboxed `/artifact-frame.html` iframe); legacy records without `html` keep the old React layout.
- Header actions: kind-specific ones (How to play · Export · Changes maango on games), then shared `StudioViewerActions`: **Fullscreen** (toggle on `document.documentElement`; browsers without the API fall back to a CSS fixed overlay via `data-pseudo-fullscreen`, z above dialogs) and **Naye tab mein khol** (opens `/studio/:kind/:id` in a new tab — a top-level route outside the shell that reloads the record from Dexie and renders the same sandboxed frame full-viewport; legacy items without `html` get a "app ke andar kholo" card instead).
- Repair states are small paper cards over the frame: "Thoda bug tha, theek kar rahi hoon…" with a progress bar while the automatic repair streams, then either the repaired artifact or a "Bug abhi bhi hai" card with a `Browser errors` collapsible and "Phir se banao". Runtime errors thrown after the initial ~4 s healthy check (for example after tapping Start) also trigger the one automatic repair pass, and the frame's layout audit reports clipped/off-screen content, content clipped by an `overflow: hidden/clip` ancestor, fixed-width artboards, an empty non-game page and disabled vertical scrolling on non-game pages as layout errors so older broken visuals and cheat sheets self-heal on their next open.
- Export downloads a standalone `.html` file for any kind that has stored `html`. Library cards show `meta.artStyle` / `meta.mechanic` chips; HTML visuals use a light placeholder cover instead of the React poster thumbnail. Generated HTML is responsive by contract: a fluid multi-column poster on wide screens that reflows into a readable single column on phones (no fixed artboards or scale scripts), so the viewer works on 390 px portraits without the rotate gate. Cheat sheets and visuals ship with the injected **NiNi Studio Kit** stylesheet (`.nini-sheet` / `.nini-poster` shells, `.nini-chit` cards, `.nini-diagram`, `.nini-sticky`, `.nini-trap`, `.nini-idea`, print rules) so the saved and exported file is self-contained and consistently styled.
- Create dialog progress: "Idea soch rahi hoon…" → progress bar while the raw HTML streams (`chars / expected`, games 15k · sheet 14k · visual 16k, capped at 95%) with live character count → for cheat sheets and visuals a separate verification call ("Verify kar rahi hoon, sab kuch sahi hai ya nahi…") → if issues were flagged, a fix call ("Jo galat tha, woh theek kar rahi hoon…") with its own streaming progress and character count → on `done`, "Check kar rahi hoon…". Cancel aborts the stream.

### Flashcards viewer
- Flashcards are structured data (`FlashcardDeckData`), not generated HTML: `FlashcardViewer` renders them natively in the same full-screen `Dialog` shell, `/studio/flashcard/:id` opens the deck standalone in its own tab, and `/flashcards` is the library (folders, open, move, delete). Decks live in the Dexie `flashcards` table (schema v5) and ride along in backup export, import and wipe. Generation streams JSON over `POST /api/studio/flashcards` with an expected 3.5k characters in the shared create dialog.
- Card anatomy: thick paper cards with a 3px ink border, 6px hard shadow, ruled-paper back and a masking-tape strip on the front. Four tones cycle per card (`hl-1`, `hl-2`, `hl-3`, `sticky`) with `text-hl-ink` or `text-foreground` for contrast in all six themes (`src/features/studio/flashcard-tones.ts`). Front: `Sawaal` pill, counter, big question, tag chip, hint marker and flip hint. Back: paper surface with a tone spine, `Jawaab` pill, tag, Markdown answer (KaTeX and highlighter), optional hint note in `sticky` and flip-back hint. Two rotated tone layers behind the active card read as a deck stack; a dot row shows unseen, current, known (`bg-hl-3`) and again (`bg-hl-2`) with screen-reader status text.
- Motion: 3D flip (`perspective: 1400px`, `preserve-3d`, `backface-visibility: hidden`, back face pre-rotated 180deg), Motion spring stiffness 280, damping 24, mass 0.9 (about 460 to 560 ms); `whileTap` scale 0.985; inactive face `aria-hidden` and `inert`. Step changes use `AnimatePresence mode="popLayout"` with enter +28 px and exit -20 px on `spring.gentle`, mirrored for previous, always resetting to the front face. Reduced motion swaps to `presets.fadeSwap` with no rotation or slide.
- Study loop: `Yaad hai` (green stamp) and `Dobara` (pink stamp) mark the current card and advance; the last mark opens the completion card (celebrating NiNi, confetti in theme colours when motion is allowed, "Deck khatam!" plus "{known} yaad, {again} dobara"). `Dobara karo ({n})` re-queues only the again cards as a fresh round (counter, dots and live region follow the round total), `Poora deck phir se` resets, `Band kar` closes. `Ulta karo` shuffles, `Phir se` resets.
- Keyboard and a11y: the key listener runs in the capture phase on `window` because Base UI's dialog focus trap stops bubbling keydowns. ArrowLeft and ArrowRight step, Space or Enter flips (unless a button or link is focused), `S` shuffles and `R` resets; keys ignore text inputs and pause on the completion card. The card button autofocuses on open, carries a full aria-label, and a `role="status"` live region announces each card and the completion line. All controls are at least 44 px; the footer stacks mark buttons over prev, flip and next on portrait and collapses to one row under 520 px viewport height.
- Library cards use `FlashcardPreview` (three fanned mini cards in deck tones with the first question on top), card count badge, topic, folder, updated date and the shared menu (open, move, delete). The kitchen sink renders the same preview plus a button that opens `FlashcardViewer`.

## 8. Copy voice

Full humour system and every screen's lines: [`docs/copy-deck.md`](copy-deck.md). Summary:

- Hinglish in Roman script, sentence case, short. Talk like a witty friend, not an app.
- Buttons say exactly what happens ("Quiz le mera", "Chat uda de", "Bhool ja") and the follow-up toast echoes it ("Chat uda diya").
- Errors: what happened + what to do, never blame the user. Empty states invite one action.
- Roast the situation, never the person. No body, identity, intelligence or mental-health jokes.
- All strings live in `src/copy/` keyed by feature; no inline literals in components.

## 9. Kitchen sink (`/dev/kitchen-sink`, dev builds only)

One page rendering every primitive and brand component, every message type (long reasoning, math, tables, code, mermaid, images, errors, interrupted), every state (empty/loading/error), the quiz card states, the share card dialog (admit payload, loading and ready states) and the settings rows — with a theme switcher (6 themes), width switcher (360 / 390 / 768 / 1440 frames) and a reduced-motion toggle. **Every UI task adds its components here** and is verified here in at least one light and one dark theme at 360 px and 1440 px before commit.
