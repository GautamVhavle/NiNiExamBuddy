<p align="center">
  <a href="https://niniexambuddy.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.png">
      <img src="docs/assets/readme/hero-light.png" alt="NiNi, a ginger pixel cat, on a ruled rough copy notebook page with the title NiNiExamBuddy and the tagline Padhai, but make it a roast." width="100%">
    </picture>
  </a>
</p>

<h1 align="center">NiNiExamBuddy</h1>

<p align="center">
  <b>Padhai, but make it a roast.</b><br>
  A Hinglish AI study buddy for Gen Z students. It roasts the syllabus, never you.
</p>

<p align="center">
  <a href="https://niniexambuddy.vercel.app"><img src="https://img.shields.io/badge/Live-niniexambuddy.vercel.app-2743D6?style=for-the-badge&amp;logo=vercel&amp;logoColor=white" alt="Live app: niniexambuddy.vercel.app"></a>
  <img src="https://img.shields.io/badge/Local--first-IndexedDB%20%C2%B7%20per%20account-1E9E73?style=for-the-badge" alt="Local-first: IndexedDB, scoped per account">
  <img src="https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20AI%20SDK%207%20%C2%B7%20Vercel-161A33?style=for-the-badge" alt="Built with React 19, AI SDK 7 and Vercel">
</p>

<p align="center">
  <a href="https://niniexambuddy.vercel.app"><b>Try it live</b></a> &nbsp;·&nbsp;
  <a href="#see-it-in-action">See it in action</a> &nbsp;·&nbsp;
  <a href="#meet-the-cast">Meet the cast</a> &nbsp;·&nbsp;
  <a href="#what-you-get">What you get</a> &nbsp;·&nbsp;
  <a href="#how-it-works">How it works</a> &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

> [!NOTE]
> **Local-first by design.** Sign in once with Google or email, then your chats, documents, learner soul, memories, quizzes and progress live in your browser's IndexedDB, scoped to your account. No server database.

Open a doubt and NiNi, the ginger pixel cat, teaches it with the **NiNi Ladder**: a desi analogy from your own interests, a step-by-step breakdown, a mnemonic you will actually remember, and one check question. Photo doubts, PDFs and DOCX files work out of the box. Feedback stamps reshape the next explanation, long-term memory remembers what tripped you up, and quizzes hunt down misconceptions. Six built-in characters, a character studio, six Rough Copy themes and a full-screen exam centre keep the whole thing feeling like a rough copy at 11 pm, not a form.

The live link opens on the public landing page at `/`, with an interactive product demo you can click around. **Login**, **Chat kholo** or **Intro shuru karo** take you through `/login` for a quick Auth0 sign in (Google or email and password), then into the app at `/chat`. Signed-in visitors skip the gate and the footer badge says it straight: Google or email login, data on your device per account.

> **Riya:** Newton ka second law cricket analogy se samjha de, formula bhi dikha, aur ek quick check question bhi pooch.
>
> **NiNi:** Bat marte hi ball boundary pe, aur bowler ka mooh utar jaata hai. Bas yahi Newton ka second law hai, bas matching jersey pehna ke.
>
> *From a real chat in the app. Run it on a topic from your own interests.*

## See it in action

<p align="center">
  <a href="docs/assets/readme/chat.png"><img src="docs/assets/readme/chat.png" alt="Desktop chat in the Rough Copy theme: NiNi answers a Newton's second law question with KaTeX formulas, highlighter marks, feedback stamps, a quiz score marker and follow-up suggestions." width="100%"></a>
</p>
<p align="center"><sub><b>Chat</b>: streamed reasoning, math, highlighter marks, stamps and suggestions in a Rough Copy ruled sheet.</sub></p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/characters.png"><img src="docs/assets/readme/characters.png" alt="Characters studio in the Raat 2 Baje dark theme with NiNi and five built-in pixel characters, each with Remix and Export actions." width="100%"></a>
      <br><sub><b>Characters studio</b>: remix a built-in or build your own, with live pixel avatars.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/quiz.png"><img src="docs/assets/readme/quiz.png" alt="Full-screen exam centre with a hall ticket, OMR sheet, Newton's second law question, four options and Cheater Buddy." width="100%"></a>
      <br><sub><b>Quiz le mera</b>: a full-screen exam centre with hall ticket, OMR sheet, chits and Cheater Buddy.</sub>
    </td>
  </tr>
</table>

<p align="center"><sub>Screenshots are from the live app with a sample learner profile.</sub></p>

## Why it hits different

- **It teaches, it does not just answer.** Every reply climbs the NiNi Ladder with a cricket, Bollywood, anime, chai or hostel analogy picked from your interests, then checks if the concept actually landed.
- **It remembers like a friend.** "Pehle intro" writes a learner soul shared by every character. Transparent memory chips, **Bhool ja**, pin, pause and wipe keep you in control of what is remembered.
- **It stays on your device.** After a quick Google or email login, everything is saved in this browser per account. No server database. Export a JSON backup, import it on another device, or wipe everything behind a typed confirmation.

## What you get

| Feature | What it does |
| --- | --- |
| **Login and accounts** | Auth0 sign-in at `/login` with **Google se aage badho** or email and password (the password is entered on Auth0's hosted page, never in app code). Every app route and model API needs a signed-in session; guests are sent to `/login` and return to the page they wanted. Sessions survive reloads with refresh token rotation, the profile menu shows the account email and has **Log out**, and each account gets its own local IndexedDB and settings on a shared browser (the first account keeps existing local data). |
| **Landing page** | Public home at `/` with a giant Hinglish headline and an app-shell live preview: sidebar and header chrome, six tabs (Doubt, Quiz, Mini game, Cheat sheet, 1-page visual, Flashcards) with ruled-sheet chat, copyable formulas, reveal answers and stamps, full exam-centre hall ticket and OMR question card with Cheater Buddy, fraction pizza player, tickable chit sheet, selectable poster laws and 3D flip cards. Bento tool cards (including a full-width flashcards flip card) jump straight into their demo tab; floating paper header with scroll-spy nav, **Login** and **Chat kholo** CTAs, **GitHub pe star do**, hover highlights, scroll progress, back-to-top that hides near the footer, animated teacher roster, creator credit and original pixel day and dusk scenes with drifting clouds. The privacy section (with a data-flow diagram) and FAQ spell out the one-time Google or email login and per-account local data, and a dark night-desk footer closes the page with auth and local-first badges, Product, Explore and Account links, GitHub and creator pills. Responsive down to 320 px. |
| **NiNi Ladder chat** | Streams reasoning and answers built as desi analogy, steps, mnemonic and one check question. Markdown renders KaTeX math, Shiki code (wrapping on phones, scrolling on desktop), GFM tables and Mermaid diagrams; bold terms get a highlighter swipe. Threads auto-title, long chats compact into a rolling summary with rewind markers, and a Dimaag meter shows context use. Empty chats open on NiNi's desk with a daily desk note and a quiet exam countdown ribbon when a goal has a date; optional idle nudges and a non-blocking chai-break reminder share one slot above the composer, and rare easter eggs stay silent in Seedha mode. |
| **Feedback stamps** | *Samajh aa gaya*, *Thoda simple karo* and *Bouncer gaya* re-explain in a new way, update mastery and feed progress. Partial or aborted replies stay saved and marked interrupted. |
| **Photos and study material** | Camera, gallery, paste or drag-and-drop up to four compressed photos per message. PDF, DOCX, TXT and MD files are parsed in the browser, chunked and searched for per-turn retrieval with inline `[S#]` citations. Scanned PDFs get a one-tap "pages ko photo bana ke bhej" shortcut. |
| **Mera Stash** | The study library: uploaded documents with pages and chunk counts, notebook folders, preview, chat-about-it and quiz-from-it actions. An empty Stash opens one drag-and-drop surface with the active character and one **Document daal** CTA; once docs land, the compact paper inbox takes over. |
| **Folder workspaces** | Every folder opens at `/f/:id` with its own Chats, Files and Brief tabs, subfolder cards, a one-tap **Is folder mein naya chat** button (lands the chat in that folder on first send, with a removable composer chip), folder breadcrumb in the chat header, folder edit, subfolder create and delete with unfiled chats, plus an optional Folder brief (up to 600 characters) NiNi follows in every chat of that folder. Sidebar folder rows link to the workspace, show a separate expand chevron, a `+` new chat shortcut (hover on desktop, always on touch) and stay drop targets for dragging chats. |
| **Saari chats and sidebar** | One page for every chat at `/chats`: search, folder filter chips, sort by newest, oldest or name, selection mode with bulk move to folder, pin or delete (one undo restores a whole bulk delete), inline rename and the same `⋯` menu as the sidebar. On desktop mouse, drag a chat row onto a sidebar folder to file it or onto Recent to unfile. Sidebar sections (pinned, folders, Recent capped at 30 with a Saari chats dekh link) stay as you left them, with Settings and Shortcuts in the profile menu. The `⌘K` / `Ctrl K` **Doubt launcher** palette is a paper panel with quick action tiles (Naya chat, Settings, Progress, Mera Stash, Flashcards, Characters, Studio pages, Saari chats), recent chats with character avatars, relative time and pin markers, folders with new-chat shortcuts, a desktop key legend, a NiNi empty state and a full-height phone drawer. |
| **Soul, onboarding and memory** | A 9-step admission interview with NiNi (*Pehle intro*, full screen on `/welcome`) creates your learner soul and starter memories. NiNi asks each question in a sticky-note bubble with a sarcastic aside that reacts to your answers (a **Seedha** chip in the top bar swaps asides, reactions and nudges to plain, joke-free lines any time, saved with your copy tone), and fills a live Admit card (side panel on desktop, ribbon plus drawer on phones) that gets stamped ADMITTED at the end, with a share button that opens the Admit card PNG for download or share (also in the Settings rerun). Progress resumes after a reload, **Baad mein** asks before skipping, and the intro never asks again once finished. Long-term memories are saved with visible chips and can be edited, pinned, paused or wiped in Settings › Yaadein, with a shared deny-list for sensitive info on both chat memories and intro seed memories. |
| **Characters studio** | NiNi the interactive pixel cat plus five built-in pixel teachers. Remix a built-in or create a character from scratch with soul, teaching style, sarcasm, analogy worlds, catchphrases, greeting and accent. Live preview and portable `nini-character` import/export cards. |
| **Quiz le mera** | 3 to 10 misconception-hunting MCQs (default 5) from the current chat or study material. Opens in a full-screen exam centre with a compact Cheater Buddy launcher (open the panel to chat; replies stream and a patrolling teacher only catches an open buddy, so hide it in time or it is confiscated briefly), hall ticket, OMR sheet, hints, chits, per-option explanations and a report card that updates mastery, with a shareable 1080x1350 PNG report card (red-pen score circle, pixel rank stamp, missed-concept chips) for download or share. |
| **Studio artifacts** | One prompt creates a sandboxed HTML **cheat sheet**, playable **mini game** or one-page **visualisation**. Cheat sheets and visuals are built in a verified pipeline: streamed build, a separate AI verification pass, a feedback-driven AI fix when anything is incomplete or broken, then immediate rendering in a full-screen viewer. They ship with the injected NiNi Studio Kit design system for consistent, responsive, print-ready layouts, runtime layout auditing and automatic self-repair, live progress and stage feedback, fullscreen, open in a new tab, export standalone `.html`, and library pages with folders. |
| **Flashcards** | A prompt or the current chat becomes a deck of 4 to 12 thick, colorful flip cards (question on the front, answer on the back) with tags and hints. Cards flip in 3D, step with arrows or keys, shuffle, and a `Yaad hai` / `Dobara` pass counts what stuck and re-queues what did not. Decks save to `/flashcards` with folders, open in a full-screen window, have their own tab link and ride along in backup export and import. |
| **Progress that celebrates** | Optional gamification with live pixel flame (streak) and brain (Dimaag Points), daily three-mission set with a +15 Dimaag Points bonus, five ranks (Backbencher, Class Monitor, Topper, Sharma Ji Ka Beta Level, Aryabhatta Mode), a daily goal ring, a concept mastery map and quiz history. A **Poster banao** button in the progress header builds a shareable 1080x1350 progress poster (rank stamp, streak, points, daily goal and solid/learning mastery chips) to download or share, hidden when gamification is off. Gamification is off by default. |
| **Look, feel and themes** | Six themes: Rough Copy, Raat 2 Baje, Chalk & Duster, Bubblegum Backbencher, Mango Lassi and Diwali Dhamaka. Starts in light Rough Copy; System follows the OS only after you pick it. Font size, density, chat width (Wide default, Focused optional), ruled or plain paper, highlighter toggle, motion (respects reduced motion), haptics and copy tone (Masti or Seedha). Settings is a `Tera desk` hub with live previews: mini theme pages plus the live appearance preview (theme, paper style, chat width), an exam countdown preview from your exam month, the level ladder and character card, the soul editor and the memory board, all saving instantly with a Saved tick. A first-load paper splash with live NiNi, the brand lockup, tagline and pencil progress fades into the first screen while the app stays inert behind it (static under reduced motion), and Settings › Chat keeps one plain helper per switch instead of repeating On/Off lines. |
| **Phones first and keyboard friendly** | 44 px touch targets, safe areas, phone bottom sheets and responsive layouts down to 320 px. The shortcuts cheat sheet (`?`, or the profile menu on touch) fingerprints the device and shows only what applies as grouped paper cards with Kalam headings, a platform badge, two columns on desktop and inline gesture diagrams on touch: ⌘ keys on Mac, Ctrl on Windows and Linux, and tap and swipe gestures on phones and tablets. Desktop also gets a `⌘K` / `Ctrl K` command palette, `⌘B` / `Ctrl B` sidebar toggle, `⌘,` / `Ctrl ,` settings and quiz keys `1` to `4`, `H` and `Enter`. |
| **Privacy and backup** | IndexedDB is the only store for study data, scoped per signed-in account; Auth0 handles login and Vercel Web Analytics collects only cookieless page views, never chat or study content. When LangSmith tracing is enabled, runs carry the account id, email and name while inputs and outputs stay hidden. Settings › Data & privacy shows a desk-space meter, a backup card listing what the JSON includes (no API keys, Auth0 credentials, passwords or settings), validated merge import with a receipt, a data route strip, delete chats, docs or memories, and a typed-confirmation wipe. If storage fills or is blocked, the app keeps working in memory and shows a banner with an export shortcut. |

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/loop-dark.png">
    <img src="docs/assets/readme/loop-light.png" alt="The NiNi Ladder loop on a ruled rough copy page: Doubt goes to the NiNi Ladder (desi analogy, steps, mnemonic, check question), then Feedback stamps (Samajh aa gaya, Thoda simple karo, Bouncer gaya), then Soul + memory and Quiz le mera, then Mastery map and Dimaag Points, with weak spots looping back to Doubt." width="100%">
  </picture>
</p>

## Meet the cast

<p align="center">
  <img src="docs/assets/readme/crew.png" alt="Six original pixel characters on tilted sticky notes: NiNi, Sharma Ji Ka Beta, Kota Wale Bhaiya, Dadi Maa, Jugaadu Senior and Filmy Director." width="100%">
</p>

<!-- AUTO:cast:start -->
| Character | Vibe | Signature line |
| --- | --- | --- |
| **NiNi** | Teri sarcastic study buddy. Roast concept ka, pyaar tera. | *Chal, isko itna simple karte hain ki tera future bhi samajh jaye.* |
| **Sharma Ji Ka Beta** | Har exam mein 99. Tujhe bhi le chalega (thoda flex karke). | *Mummy ne bola tha tujhe bhi samjha doon.* |
| **Kota Wale Bhaiya** | Concept clear, PYQ pe pakad, motivation free. | *Concept clear hona chahiye, beta.* |
| **Dadi Maa** | Pyaar se samjhayegi, taane free milenge. | *Arre beta, suno dhyaan se.* |
| **Jugaadu Senior** | Smart padhai ka guru. Priority pehle, panic baad mein. | *Scene ye hai…* |
| **Filmy Director** | Har concept ek blockbuster. Popcorn ready rakh. | *Lights, camera, concept!* |
<!-- AUTO:cast:end -->

Every built-in can be remixed, and **Apna character bana** opens a two-pane editor (form on the left, live preview chat on the right, or tabs on phones). NiNi's canvas is alive at 60 fps: she breathes, blinks (sometimes twice), twitches her ears, glances around and fidgets when you pause, and follows your cursor with her eyes leading and her head tilt trailing. Tap her for tricks with fish, yarn, butterflies, lasers and sparkles. Every pixel teacher does the same: idle looks, little hops, double blinks, cursor leans and heart eyes when poked.

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/flow-dark.png">
    <img src="docs/assets/readme/flow-light.png" alt="How NiNiExamBuddy works on a ruled rough copy page: the local-first browser runs the React 19 SPA with IndexedDB via Dexie; POST /api/* sends context and history to one stateless Vercel Function built with Hono and zod, which calls OpenCode Go running DeepSeek via LangChain.js and streams reasoning and text back, plus UI message stream and data parts to the browser. LangSmith tracing is optional and off by default." width="100%">
  </picture>
</p>

- **One stateless API.** `api/index.ts` is the Vercel Function entry and `server/run.ts` serves the same Hono app on Cloud Run (`Dockerfile`). The browser owns all data; `/api/chat` receives a budgeted context and streams reasoning, text, sources, suggestions, title, memory ops and compaction updates back. Side-calls can never fail the main reply.
- **Stable-prefix prompts, tiered budgets.** Rules, persona, soul and thread memory sit before the history window, and per-turn study context is attached server-side. Five levels from Chhota Recharge to Baahubali Brain set token budgets and model routing, with automatic compaction and retrieval in the browser via MiniSearch.
- **Full details.** [`docs/architecture.md`](docs/architecture.md) covers the chat lifecycle, context layers, trim order, side-call timeouts and API table. [`docs/ai-engineering.md`](docs/ai-engineering.md) has every prompt rule and routing decision.

## Built with

<!-- AUTO:stack:start -->
| Layer | Built with |
| --- | --- |
| Frontend | React 19.3 · Vite 8.4 · TypeScript 7.0 · Tailwind CSS 4.3 · Motion 15.0 · React Router 8.5 |
| UI | shadcn/ui + Base UI (`@base-ui/react` 1.9) · Streamdown 2.8 (KaTeX, Shiki, Mermaid) · Sonner 2.0 |
| Backend | Hono 5.0 on Vercel Function or Cloud Run · zod 4.6 · AI SDK 7.1 |
| AI | LangChain.js 1.5 · `@langchain/deepseek` 1.1 · optional LangSmith tracing |
| Auth | Auth0 SPA SDK (`@auth0/auth0-react` 2.31) · `jose` 6.3 JWT verification |
| Local data and retrieval | Dexie 4.4 (IndexedDB) · Zustand 5.1 · MiniSearch 7.2 · unpdf 3.1 · mammoth 1.13 · browser-image-compression 2.0 |
<!-- AUTO:stack:end -->

## Run it locally

**Prerequisites:** Node.js `^20.19.0 || >=22.12.0`, npm, and the [Vercel CLI](https://vercel.com/docs/cli) for full-stack local dev.

```bash
npm install
cp .env.example .env.local   # then add OPENCODE_API_KEY and VITE_AUTH0_CLIENT_ID
set -a; . ./.env.local; set +a
vercel dev --yes --listen 3000
```

Open <http://localhost:3000>. For frontend-only work use `npm run dev` (API routes will not exist). Vercel CLI 53.x does not read `.env.local` itself, so export the variables as shown or copy the file to `.env`. `npm run server` starts the same Hono API on port 8080 for Cloud Run parity; point `VITE_API_BASE_URL` at it when using `npm run dev`.

```bash
npm run typecheck
npm run lint
npm run build
npm run check:readme
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-chat.ts --matrix
```

`VITE_AUTH0_DOMAIN`, `VITE_AUTH0_AUDIENCE`, `AUTH0_DOMAIN` and `AUTH0_AUDIENCE` already ship with working defaults in `.env.example`; `VITE_AUTH0_CLIENT_ID` is the public id of the `NiNiExamBuddy Web` Auth0 SPA application. Full setup, Auth0 tenant resources, every environment variable, deployment, abuse protection, security headers, CSP and optional LangSmith tracing live in [`docs/operations.md`](docs/operations.md).

## Docs

| Doc | What is inside |
| --- | --- |
| [`docs/architecture.md`](docs/architecture.md) | Runtime shape, chat lifecycle, context layers, budgets, endpoints and data flow |
| [`docs/operations.md`](docs/operations.md) | Local setup, scripts, env vars, Auth0 authentication, deployment, rate limiting, security headers, CSP and tracing |
| [`docs/design-system.md`](docs/design-system.md) | Rough Copy tokens, motion system, signature interactions, layout rules and screen specs |
| [`docs/ai-engineering.md`](docs/ai-engineering.md) | Prompt architecture, compaction, soul and memory, retrieval, model routing and safety |
| [`docs/copy-deck.md`](docs/copy-deck.md) | The Hinglish humour system and every screen's copy |
| [`docs/pixel-characters.md`](docs/pixel-characters.md) | How NiNi and the pixel buddies are drawn, animated, themed and shipped |
| [`docs/ai-elements.md`](docs/ai-elements.md) | Mandatory AI Elements and shadcn composition contract for chat surfaces |
| [`docs/repository-guide.md`](docs/repository-guide.md) | Repository layout, asset replacement guide, agents and skills map, testing policy |
| [`docs/README-MAINTENANCE.md`](docs/README-MAINTENANCE.md) | How this README and its artwork stay in sync with the app |
| [`PLAN.md`](PLAN.md) | Product spec, 10-phase implementation plan, follow-ups and asset prompts |

## Working on this repo

- **Keep the README fresh.** `npm run check:readme` validates relative links and images, in-page anchors, image alt text and sizes, AUTO blocks, theme coverage, `og.png` metadata and env docs. `npm run sync:readme` regenerates the cast and stack tables from `shared/personas.ts` and `package.json`. The source map for every README section is in [`docs/README-MAINTENANCE.md`](docs/README-MAINTENANCE.md).
- **Testing is intentionally deferred.** Verification is `npm run typecheck && npm run lint && npm run build`, the manual prompt smoke checks (`scripts/smoke-chat.ts`, `scripts/smoke-studio.ts`), `npm run check:readme`, and screen checks across themes and widths (360 to 390 px and 1440 px) under `vercel dev`.
- **Agent rules.** Start with [`.github/copilot-instructions.md`](.github/copilot-instructions.md); file-scoped rules live in [`.github/instructions/`](.github/instructions/) and reviewer checklists in [`.github/agents/`](.github/agents/).

## Credits

- Built by [Gautam Vhavle](https://gautamvhavle.xyz/) ([GitHub](https://github.com/GautamVhavle)).
- Typefaces: Bagel Fat One, Figtree, Kalam and JetBrains Mono (SIL Open Font License).
- NiNi and every pixel buddy are original art drawn for this project. The grid, palette and animation notes are in [`docs/pixel-characters.md`](docs/pixel-characters.md).
- Product direction and art prompts: [`PLAN.md`](PLAN.md), [`docs/design-system.md`](docs/design-system.md) and [`docs/copy-deck.md`](docs/copy-deck.md).

## License

No open-source license has been chosen yet. The repository is public to view and fork on GitHub; please ask before reusing the code elsewhere.

<p align="center"><sub>Built with chai, backlogs and a lot of masala.</sub></p>
