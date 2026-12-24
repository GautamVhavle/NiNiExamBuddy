<p align="center">
  <a href="https://niniexambuddy.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/hero-dark.png">
      <img src="docs/assets/readme/hero-light.png" alt="NiNi, a ginger pixel cat, on a ruled rough copy notebook page with the title NiNiExamBuddy, the tagline Padhai, but make it a roast and notes about local-first login and memory." width="100%">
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
  <a href="#try-these-questions">Try these questions</a> &nbsp;·&nbsp;
  <a href="#what-you-get">What you get</a> &nbsp;·&nbsp;
  <a href="#faq">FAQ</a> &nbsp;·&nbsp;
  <a href="#run-it-locally">Run it locally</a>
</p>

> [!NOTE]
> **Local-first by design.** Sign in once with Google or email and password on Auth0's hosted page, then your chats, documents, learner soul, memories, quizzes and progress live in your browser's IndexedDB, scoped to your account. No server database, no password in app code.

Open a doubt and NiNi, the ginger pixel cat, teaches it with the **NiNi Ladder**: a desi analogy from your own interests, a step-by-step breakdown, a mnemonic you will actually remember, and one check question. Photo doubts, PDFs, DOCX and notes work out of the box. Feedback stamps reshape the next explanation, long-term memory remembers what tripped you up, and quizzes hunt down misconceptions. Six built-in teachers with Hinglish voices, a character studio, six Rough Copy themes, a full exam centre and a small studio of quizzes, games, flashcards, chit notes and visual posters keep the whole thing feeling like a rough copy at 11 pm, not a form.

The live app is at [niniexambuddy.vercel.app](https://niniexambuddy.vercel.app): the public landing page opens at `/`, with an interactive product demo you can click around. **Chat kholo**, **Intro shuru karo** or the footer **Login** link take you through `/login` for the quick Auth0 sign in, then into the app at `/chat`.

> **Riya:** Newton ka second law cricket analogy se samjha de, formula bhi dikha, aur ek quick check question bhi pooch.
>
> **NiNi:** Bat marte hi ball boundary pe, aur bowler ka mooh utar jaata hai. Bas yahi Newton ka second law hai, bas matching jersey pehna ke.
>
> *A real chat from the app. Run it on a topic from your own interests.*

## See it in action

<p align="center">
  <a href="docs/assets/readme/chat.png"><img src="docs/assets/readme/chat.png" alt="Desktop chat in the Rough Copy theme with the current sidebar: NiNi answers a Newton's third law question using a cricket analogy, highlighter marks, a KaTeX formula, an exam trap note, feedback stamps and follow-up chips." width="100%"></a>
</p>
<p align="center"><sub><b>Chat</b>: the NiNi Ladder with desi analogy, formula, exam trap, stamps and follow-up chips in a ruled sheet.</sub></p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/characters.png"><img src="docs/assets/readme/characters.png" alt="Characters studio in the Raat 2 Baje dark theme: the create card with Sawaal, default pixel cat NiNi, Sharma Ji Ka Beta, Kota Wale Bhaiya, Dadi Maa, Jugaadu Senior and Filmy Director, with Remix and Export." width="100%"></a>
      <br><sub><b>Characters studio</b>: remix a built-in, or build your own teacher from scratch.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/quiz.png"><img src="docs/assets/readme/quiz.png" alt="Full-screen exam centre with a hall ticket, OMR bubbles, Newton's third law question with four options and an open Cheater Buddy panel." width="100%"></a>
      <br><sub><b>Exam centre</b>: hall ticket, OMR, hints, chits and a Cheater Buddy who only gets caught if you leave him open.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/stash.png"><img src="docs/assets/readme/stash.png" alt="Mera Stash study desk with a paper upload inbox, folder tree and PDF document cards that can start a chat or a quiz." width="100%"></a>
      <br><sub><b>Mera Stash</b>: PDFs, DOCX and notes in folders, ready to become a chat or a quiz.</sub>
    </td>
    <td width="50%" valign="top">
      <a href="docs/assets/readme/appearance.png"><img src="docs/assets/readme/appearance.png" alt="Settings Look and feel page in the Rough Copy theme with the Tera desk index, live chat preview, and six theme cards including Raat 2 Baje, Chalk and Duster, Bubblegum Backbencher, Mango Lassi and Diwali Dhamaka." width="100%"></a>
      <br><sub><b>Look &amp; feel</b>: six themes, live preview and a Tera desk index that keeps Settings easy to scan.</sub>
    </td>
  </tr>
</table>

<p align="center"><sub>Screenshots are from the current app with a sample learner profile. Ask your own question at <a href="https://niniexambuddy.vercel.app">niniexambuddy.vercel.app</a>.</sub></p>

## Try these questions

Every reply starts from your question, your exam goal and your interests. Here are prompts that show what the app can do, and what comes back:

| You want | Ask NiNi like this | What comes back |
| --- | --- | --- |
| A concept that finally clicks | `Newton ka third law cricket ke example se samjha de, formula bhi dikha aur ek quick check question pooch.` | Desi analogy, step-by-step explanation, highlighted terms, formula, an exam trap and one check question. Then stamps (`Samajh aa gaya`, `Thoda simple karo`, `Bouncer gaya`) and follow-up chips. |
| A photo doubt solved | Attach `question.jpg` and write `Is question ko solve kar, steps dikha aur bata ye kis concept ka hai.` | The question is read from the photo and explained with steps, the concept is named, and a quiz can follow in one tap. |
| Notes turned into a quiz | Add your PDF to Mera Stash, then ask `Is PDF ke Newton laws chapter se 5 tricky MCQs bana, options mein common mistakes rakh.` | A full-screen exam centre quiz with 3 to 10 MCQs, hints, OMR bubbles, per-option explanations and a shareable report card. |
| Flashcards that stick | `Thermodynamics ke 8 flashcards banao: laws, formulas aur common traps.` | A flip deck with tags and hints, `Yaad hai` and `Dobara` rounds, and weak cards re-queued. |
| A mini game | `Fractions ko pizza delivery game bana de, 3 levels ke saath.` | A playable HTML game saved under Mini games, playable full-screen and exportable as a standalone file. |
| A chit for the exam hall | `Photosynthesis ke saare formulas, traps aur examples ek compact chit pe.` | A verified chit-style cheat sheet with sections, formulas, traps and quick recall, saved under Cheat sheets. |
| One-page revision poster | `Integration ke saare methods aur steps ek 16:9 poster mein.` | A verified one-page visual poster with flow, formulas and examples, saved under Visualisations. |
| A folder that behaves your way | Set a Folder brief: `Har chat mein pehle simple analogy, phir exam-level question.` | Every chat started in that folder follows the brief, with a removable composer chip showing where it came from. |
| Plain talk, no jokes | Switch Copy tone to `Seedha`, or ask `Yaar ye topic samajh nahi aa raha, ekdum simple words mein samjha de.` | The same teaching ladder without the sarcasm or roast lines, for days when you just want the concept. |

## What you get

| Feature | What it does |
| --- | --- |
| **Login and accounts** | Auth0 sign-in at `/login` with **Google se aage badho** or email and password on Auth0's page. Every app route and model API needs a signed-in session; guests return to the page they wanted. Sessions survive reloads, the profile menu shows the email, and each account gets its own local IndexedDB and settings on a shared browser. |
| **Landing page** | Public home at `/`: Hinglish headline, interactive demo (chat, exam centre, mini game, cheat sheet, visual and flashcards tabs), bento tool cards, pixel teachers, a self-learning demo, data flow, FAQ, one **Chat kholo** CTA (guests via `/login`) and dark footer. Works to 320 px. |
| **NiNi Ladder chat** | Streams reasoning and answers built as analogy, steps, mnemonic and a check question; long replies open at their first line. Markdown renders KaTeX math, Shiki code, GFM tables and Mermaid diagrams. Threads auto-title, chats compact into a rolling summary, a Dimaag meter shows context use, and some replies get a taped exam meme (off in Seedha). Every chat keeps its own context; only folder Files and the folder brief are shared across a folder's chats. Empty chats show a desk note and exam countdown; a chai-break reminder and easter eggs share one quiet slot above the composer. |
| **Feedback stamps** | **Samajh aa gaya**, **Thoda simple karo** and **Bouncer gaya** re-explain in a new way, update mastery and feed progress. Partial or aborted replies stay saved and marked interrupted. |
| **Photos and study material** | Up to four compressed photos per message from camera, gallery, paste or drag-and-drop. PDF, DOCX, TXT and MD files are parsed in the browser, chunked and searched with per-turn `[S#]` citations; scanned PDFs get a one-tap "pages ko photo bana ke bhej" shortcut. |
| **Mera Stash and folders** | Your study desk: an empty Stash shows one drop surface with the active character and one **Document daal** CTA; once files land, a compact paper inbox takes over. Folders hold documents and subfolders, doc previews open with chat-about-it and quiz-from-it actions, and every folder at `/f/:id` has Chats, Files and Brief tabs plus **Is folder mein naya chat**. |
| **Saari chats and sidebar** | The sidebar starts with **Naya chat**, doubt search, **Mera Stash**, a collapsible **Studio** group (Quiz, Mini games, Cheat sheets, Visualisations, Flashcards), **Characters** and **Progress**, then pinned chats, folders and recent chats. The profile menu holds account email, Settings, Shortcuts, Pehle intro, Backup and Log out. Thread rows rename inline, pin, move or delete with undo, and drag onto folders on desktop. `/chats` adds search, filters, sort, bulk actions and delete. |
| **Pehle intro, soul and memory** | A 9-step admission interview with NiNi builds your learner soul and starter memories, with a sarcastic aside that reacts to each answer and a live Admit card stamped ADMITTED and shareable as a PNG. Progress resumes after reload, **Baad mein** asks before skipping, and the intro never asks again once done. Settings › Yaadein shows memories on a sticky-note board; edit, pin, pause or wipe them, with a shared deny-list. |
| **Self-learning** | One-tap questions save notes for this chat, folder or everywhere; edit, pin, pause or wipe in Settings. |
| **Characters studio** | NiNi plus five built-in pixel teachers, each with their own teaching style, analogy worlds and voice. Tap **Awaaz suno** on a cast card for a sample, remix a built-in or build your own with a voice picker, live preview, custom avatar, import and export. NiNi and the pixel buddies breathe, blink, fidget, look around and react to taps and pokes. |
| **Character voices** | Replies have a **Suno** action that reads them in the active character's Hinglish voice; turn on **Jawab khud suno** in Settings › Chat ka mood to auto-play replies. Cast cards and editor play samples, clips cache per account, and ElevenLabs runs server-side via `/api/voice`. |
| **Mic se likho** | First use ~163 MB speech model background mein download hota hai, progress mic ke andar ring aur % mein. Phir mic se bol ke draft bharta hai (GPU WebGPU/WebGL ya CPU), audio device se bahar nahi jaata. Settings › Mic mein model, load/unload, delete. English ke liye best. |
| **Exam centre** | 3 to 10 misconception-hunting MCQs (default 5) from a chat, Stash file or topic; a quiz from a chat only uses that chat's transcript, files and shaky concepts. Full-screen exam centre with hall ticket, OMR sheet, hints, chits and per-option explanations. Cheater Buddy stays open only while you hold him; a patrolling teacher catches him (never you) if you leave him out. Finished runs get a report card, a shareable 1080x1350 PNG and a place in Studio **Quiz** at `/quizzes`. |
| **Studio artifacts** | One prompt makes a sandboxed HTML **cheat sheet**, **mini game** or one-page **visual**. Cheat sheets and visuals pass through streamed build, AI verification and a feedback-driven fix pass, then a full-screen viewer. Lives under `/games`, `/cheatsheets` and `/visualisations` with folders, fullscreen, new tab and standalone `.html` export. |
| **Flashcards** | A prompt or current chat becomes a deck of 4 to 12 flip cards with tags and hints. Cards flip in 3D, step with arrows or keys, shuffle, and `Yaad hai` / `Dobara` rounds count what stuck and re-queue the rest. Decks live under `/flashcards` with folders and ride along in backups. |
| **Progress that celebrates** | Optional gamification with a pixel flame streak, Dimaag Points, three daily missions with a +15 bonus, five ranks (Backbencher, Class Monitor, Topper, Sharma Ji Ka Beta Level, Aryabhatta Mode), a daily goal ring and concept mastery map. **Poster banao** builds a shareable 1080x1350 progress poster. Gamification is off by default. |
| **Look, feel and themes** | Six themes: Rough Copy, Raat 2 Baje, Chalk & Duster, Bubblegum Backbencher, Mango Lassi and Diwali Dhamaka. Adjust font size, density, chat width (Wide or Focused), ruled or plain paper, highlighter, motion, haptics, Copy tone (Masti or Seedha) and Exam memes. Settings is a **Tera desk** hub with live previews for themes, paper, width, counts, levels, characters, soul and memory. First load opens on a ruled-paper splash with live NiNi, then fades into the app. |
| **Phones first and keyboard friendly** | 44 px touch targets, safe areas, bottom sheets and layouts down to 320 px. The shortcuts sheet shows only what applies to the device. Desktop gets `⌘K` / `Ctrl K` doubt search, `⌘B` / `Ctrl B` sidebar toggle, `⌘,` / `Ctrl ,` settings and quiz keys `1` to `4`, `H` and `Enter`. |
| **Privacy and backup** | IndexedDB is the only study-data store, scoped per signed-in account. Auth0 handles login; Vercel Web Analytics counts cookieless page views; optional LangSmith tracing hides inputs and outputs. Settings › Data & privacy has a desk-space meter, JSON backup export, validated merge import with receipt, per-area deletes, a data-route diagram and a typed-confirmation wipe. If storage fills or is blocked, the app works in memory and offers an export shortcut. |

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

Remix a built-in or press **Apna character bana** for a two-pane editor (form left, live chat right, phone tabs). Tap **Awaaz suno** on any teacher card to hear its Hinglish sample. NiNi and every pixel teacher are alive at 60 fps: they breathe, blink, twitch ears, glance around, fidget when idle, follow your cursor, tilt toward it and hop with heart eyes when poked. Tap NiNi for fish, yarn, butterfly, laser and sparkle tricks. The create card stars **Sawaal**, a faceless question-mark draft whose eyes track your cursor.

## How it works

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/readme/flow-dark.png">
    <img src="docs/assets/readme/flow-light.png" alt="How NiNiExamBuddy works on a ruled rough copy page: Google or email Auth0 login opens the React 19 browser SPA with IndexedDB via Dexie, scoped per account; POST /api/* sends context and history to one stateless Vercel Function built with Hono and zod that verifies the Auth0 JWT and calls OpenCode Go running DeepSeek via LangChain.js, streaming reasoning and text back plus UI message stream and data parts. LangSmith tracing is optional and off by default." width="100%">
  </picture>
</p>

- **One stateless API, Auth0 at the gate.** `api/index.ts` is the Vercel Function entry and `server/run.ts` serves the same Hono app on Cloud Run (`Dockerfile`). Auth0 handles Google and email login; the browser sends its Auth0 access token and the API verifies the JWT. The browser owns all study data, and `/api/chat` receives a budgeted context and streams reasoning, text, sources, titles, memory ops and compaction updates back. Side calls never fail the main reply.
- **Character voices, server-side key.** `/api/voice` streams Hinglish audio from ElevenLabs (Flash v2.5) for allowlisted presets using `ELEVENLABS_API_KEY`; clips cache per account in IndexedDB, bundled samples live in `public/assets/voices/`.
- **Stable-prefix prompts, tiered budgets.** Rules, persona, soul and thread memory sit before the history window, while per-turn study context is attached server-side. Five levels from Chhota Recharge to Baahubali Brain set token budgets and model routing, with automatic compaction and browser-side retrieval via MiniSearch.
- **Full details.** [`docs/architecture.md`](docs/architecture.md) covers the chat lifecycle, context layers, trim order, side-call timeouts and API table. [`docs/ai-engineering.md`](docs/ai-engineering.md) has every prompt rule and routing decision.

## Run it locally

**Prerequisites:** Node.js `^20.19.0 || >=22.12.0`, npm, and the [Vercel CLI](https://vercel.com/docs/cli) for full-stack local dev.

```bash
npm install
cp .env.example .env.local   # then add OPENCODE_API_KEY, ELEVENLABS_API_KEY and VITE_AUTH0_CLIENT_ID
set -a; . ./.env.local; set +a
vercel dev --yes --listen 3000
```

Open <http://localhost:3000>. For frontend-only work use `npm run dev` (API routes will not exist). Vercel CLI does not read `.env.local` itself, so export the variables as shown or copy the file to `.env`. `npm run server` starts the same Hono API on port 8080 for Cloud Run parity; point `VITE_API_BASE_URL` at it when using `npm run dev`. Without `ELEVENLABS_API_KEY` chat still works; voices show a calm setup message.

```bash
npm run typecheck
npm run lint
npm run build
npm run check:readme
SMOKE_AUTH_TOKEN="<access token>" npx tsx scripts/smoke-chat.ts --matrix
```

The Auth0 domain and audience defaults ship in `.env.example`; `VITE_AUTH0_CLIENT_ID` is the public client id of the `NiNiExamBuddy Web` Auth0 SPA application. Full Auth0 tenant setup, every environment variable, deployment, rate limiting, security headers, CSP and optional LangSmith tracing live in [`docs/operations.md`](docs/operations.md).

## FAQ

**Is NiNiExamBuddy free?**
Yes. All features are free right now, with no paywall or trial timer.

**Do I need an account?**
Yes, one quick Auth0 sign in with Google or email and password. The password stays on Auth0's hosted page. App routes and model APIs need a signed-in session, and each account gets its own local data.

**Which classes and exams does it support?**
Class 6 to 12 (Science, Commerce, Arts), JEE, NEET, CAT, GATE, other government exams, college, working professionals and curious learners.

**Does it work without internet?**
Saved chats, documents, memories and settings stay readable offline. New AI replies, quizzes and studio artifacts need internet; an offline strip appears when the network drops.

**Can I use my own notes and photos?**
Yes. Add PDF, DOCX, TXT or MD files to Mera Stash, or send up to four photos with a question; chat, quiz, folders and Folder briefs all work with them.

**What happens to my data?**
Study data stays in your browser's IndexedDB. Export a JSON backup, import it on another device, or wipe areas behind a typed confirmation. No server database stores your content.

**Can I change how teachers teach?**
Yes. Remix or create teachers in Characters studio, import/export character cards, and switch Masti (sarcastic) or Seedha (plain) copy tone anytime.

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
| [`PLAN.md`](PLAN.md) | Product spec, implementation plan, follow-ups and asset prompts |

## Working on this repo

- **Keep the README fresh.** `npm run check:readme` validates relative links and images, in-page anchors, alt text, asset sizes, AUTO blocks, theme coverage, `og.png` metadata and env docs. `npm run sync:readme` regenerates the cast and stack tables from `shared/personas.ts` and `package.json`. The source map for every README section is in [`docs/README-MAINTENANCE.md`](docs/README-MAINTENANCE.md).
- **Testing is intentionally deferred.** Verification is `npm run typecheck && npm run lint && npm run build`, the manual prompt smoke checks (`scripts/smoke-chat.ts`, `scripts/smoke-studio.ts`), `npm run check:readme`, and screen checks across themes and widths (320 to 390 px and 1440 px).
- **Agent rules.** Start with [`.github/copilot-instructions.md`](.github/copilot-instructions.md); file-scoped rules live in [`.github/instructions/`](.github/instructions/) and reviewer checklists in [`.github/agents/`](.github/agents/).

## Credits

- Built by [Gautam Vhavle](https://gautamvhavle.xyz/) ([GitHub](https://github.com/GautamVhavle)).
- Typefaces: Bagel Fat One, Figtree, Kalam and JetBrains Mono (SIL Open Font License).
- NiNi and every pixel buddy are original art drawn for this project. The grid, palette and animation notes are in [`docs/pixel-characters.md`](docs/pixel-characters.md).
- Character voices: ElevenLabs (Flash v2.5); mapping and samples in [`shared/voices.ts`](shared/voices.ts) and `public/assets/voices/`.
- Local mic: [Phonon-2](https://github.com/unvop/phonon-2-web) (Apache-2.0 engine, CC BY 4.0 model).
- Product direction and art prompts: [`PLAN.md`](PLAN.md), [`docs/design-system.md`](docs/design-system.md) and [`docs/copy-deck.md`](docs/copy-deck.md).

## License

No open-source license has been chosen yet. The repository is public to view and fork on GitHub; please ask before reusing the code elsewhere.

<p align="center"><sub>Built with chai, backlogs and a lot of masala.</sub></p>
