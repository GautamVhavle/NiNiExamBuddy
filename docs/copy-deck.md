# Copy Deck — the humour system

The app's jokes are designed, not improvised. This deck seeds `src/copy/` and sets the voice every agent extends. The AI's replies are funny because of the prompts (`docs/ai-engineering.md`); the **interface** is funny because of this file.

## 1. Rules

1. **Clarity first, joke second.** Button labels say exactly what happens (`Chat uda de`, `Quiz le mera`). The joke lives in the helper line, placeholder, toast, empty state, loading line or tooltip — never in a way that hides what a control does.
2. **One joke per view region.** A card can have a funny title *or* a funny description, not both. Silence makes the jokes land.
3. **Rotate, don't repeat.** Frequently varied lines (loading lines, thinking labels, nudges, toasts) are a pool. `pickLine(pool, key)` returns a line not shown in the last N picks for that key (session memory), deterministic per message id when re-rendered. Welcome, empty-state and composer copy stay deterministic and soul-aware instead of rotating.
4. **Personalise.** Lines can use `{name}`, `{subject}` (a scary subject), `{character}`, `{streak}`. Missing value → use a variant without the token. Verb gender follows `addressAs` via `g('samjha', 'samjhi', 'samajh aaya')` helper; default neutral.
5. **Roast the situation, never the person.** Allowed targets: syllabus, exams, textbooks, Monday, physics, the app itself, procrastination, the time of night, NiNi's own ego. Never: intelligence, looks, body, money, family, identity, mental health.
6. **Serious moments stay serious.** Destructive confirms are clear (a light line in the description is fine); errors explain what to do; anything about stress or wellbeing has no jokes.
7. **Hinglish in Roman script, sentence case, short.** ≤ 70 chars for toasts and chips, ≤ 110 for helper lines.
8. **Settings has a "Seedha mode"** (`settings.copyTone: 'masti' | 'seedha'`): `seedha` swaps every pool for its plain first line (`pool[0]` is always the plain, joke-free version). Accessibility and exam-week sanity.

## 2. Structure in code

```ts
// src/copy/index.ts — typed, nested by feature
export const copy = { chat, composer, thinking, stamps, memory, sidebar, quiz, progress, onboarding, settings, errors, empty, toasts, time, easterEggs } as const
// src/copy/pick.ts
export function pickLine(pool: readonly string[], key: string, vars?: Record<string, string | undefined>): string
export function g(addressAs: Soul['addressAs'] | undefined, masc: string, fem: string, neutral: string): string
```
Pools are `readonly string[]` with the plain line first.

## 3. The deck (seed lines — extend in the same voice)

### Landing page (`/`)
- Home is `/`, app chat is `/chat`; onboarding still lands on `/chat`.
- Hero: `Tera Hinglish study buddy` · `Google ya email se login · Free · Tere device pe`; H1 `padhai, but make it a roast.`; body `NiNi concept ko desi analogy, highlighter aur ek chhoti si roast se samjhati hai. Phir quiz, flashcards, game ya chit notes se pakka karwati hai.`; for-everyone line `Class 6 se college, JEE, NEET, CAT, GATE ya job ke beech ka doubt: sab yahin clear.`
- Hero CTAs: `Intro shuru karo` (pending onboarding, to `/welcome`) or `Chat shuru karo` (returning, to `/chat`); secondary `Tools dekho`; hint `Google ya email se free login • 60 second intro • Data tere device pe`; demo hint `Tab pe click karke ghum le`; mobile hint `Tab pe tap karke ghum le`.
- Header CTAs: `GitHub pe star do` (to `github.com/GautamVhavle/NiNiExamBuddy`), `Login` (to `/login`), `Chat kholo` (to `/chat`); mobile menu adds the note `Google ya email se ek baar login, phir seedha padhai.` Footer: night-desk dark surface with badges `Google ya email se login` and `Data tere device pe, per account`, columns Product (`Chat kholo · Mera Stash · Flashcards · Characters · Progress`), Explore (`Kaise chalta hai · Tools · Teachers · Data aur privacy · Sawaal`), Account (`Login · Naya account · Pehle intro · Settings`), creator pill `Banaya Gautam Vhavle ne` + `gautamvhavle.xyz`, note `Sab kuch tere browser mein rehta hai, har account ke liye alag.` and sign-off `Chai, thodi si neend aur ek NiNi ke saath bana.` Back-to-top button `Upar chalo`.
- Demo workspace: app-shell-style frame (not a browser window) with sidebar brand `NiNi ExamBuddy`, `Naya chat` blue pill, `Padhai workspace` sidebar label, green live dot, `Live demo` label + `Asli app mein sab kuch live` note, main header chips `Shortcuts`, `Quiz le mera`, `7%` and a real `Chat ↗` link. Six tabs with hints: `Doubt · Doubt solve`, `Quiz · Exam centre`, `Mini game · Khel ke samjho`, `Cheat sheet · Chit notes`, `1-page visual · Ek page poster`, `Flashcards · Flip cards`. Panel titles: `Newton ka third law`, `Newton ke Teen Kanoon`, `Fraction ka Pizza Dhamaka`, `Photosynthesis ka Stadium Innings`, `Newton ke 3 Laws, ek page mein`, `Newton Laws: Flip Deck`. Mobile hint `Tab pe tap karke ghum le`.
- Doubt demo: persona header `NiNi` + `online · thodi chhupi ustad`, context chips `Class 11 · Physics`, `Hinglish mode`; sticky user note with time `10:42 PM`; ruled reply sheet kicker `Seedhi baat`, badge `NiNi Ladder`, heading `Newton ka third law`, highlighted line `barabar aur ulta reaction`, formula chip `F_AB = - F_BA` with copy action `Formula copy karo` -> `Copy` -> `Copy ho gaya`, mnemonic `🧠 Yaad rakhne ka jugaad: Action aur reaction best friends hain, kabhi alag nahi hote.`, check question with `Jawab dekho` / `Jawab chhupa de`; stamps `Samajh aa gaya 😎 · Thoda simple karo 🥲 · Bouncer gaya 💀` with replies `Shabaash! Agle concept pe chalte hain.` / `Theek hai, aur chhote examples mein todte hain.` / `Koi na, ekdum shuru se samjhate hain.`; `Aage kya?` suggestions `Ek aur example do`, `Iska trap batao`; composer `Apna doubt likh…`, `Photo, PDF ya type: kuch bhi bhej de.`, persona chip `NiNi`, tier chip `M · Medium Masala`.
- Quiz demo: `NiNi Exam Centre` header with `Newton ke Teen Kanoon`, `Aasan · 3 sawaal`, score `0 / 3` -> `1 / 3`, timer `00:28`; hall ticket (Candidate `Riya`, Roll no `TF2QFAAM`, Subject `Newton's Laws`, Paper `Aasan`, Sawaal `3`, Time `00:28`, Marks `0 / 3`, OMR sheet, tip `Dhyan se padh. Sahi jawab pe next unlock, galat pe ek aur chance. Hint lene pe aadhe points.`); question `Ek cricket ball (mass 0.2 kg) ko bat se maara jaata hai. Bat ka force 20 N hai. Ball ka acceleration kitna hoga?` with options `0.01 m/s²`, `20 m/s²`, `100 m/s²` (correct), `4 m/s²`, concept tag `Newton's second law`, footer hint `1–4 se option chun, Enter se aage badh`, actions `Chit kholo` / `Chit band kar` and `Aage badh`; Cheater Buddy dock `Cheater Buddy` / `Exam mein kaam aayega` with messages `Teacher chale gaye. Buddy wapas hai.`, chit message `Hint: a = F / m. Mass se divide karo, multiply mat karo.`, input `Buddy se poochh...` and reply `Ssshh… pehle khud try kar, phir bataunga.`
- Mini game demo: dialog chrome `Mini game · Jugaadu Senior`, title `Pizza Fraction Dhamaka`, `NiNi style` badge, close `Band kar`, round `Round 1 / 6`, `0 pts`, equation `2/8 + 3/8 = ?`, prompt `NiNi ne 2/8 pizza khaya, tu 3/8. Dono ne milke kitna kha liya?`, options `5/16`, `5/8` (correct), `6/8`, `1/8`, hint `Hint: same denominator ho toh sirf upar wale numbers jodo.`, footer chips `Kaise khelna hai`, `Changes maango`, `Download` and `Sahi option chuno, points kamao. Galat pe ek aur try.`
- Cheat sheet demo: kicker `Cheat sheet · Class 10 · Biology`, title `Photosynthesis ka Stadium Innings`, `Chit notes` badge, hook `Yaad rakh: pehle floodlight, phir kitchen.`; chits `Stadium ka map` / `Light reaction` / `Calvin cycle` with tick buttons (`Chit ko yaad ho gaya mark karo`), `Formula` chips (`Light reaction`, `Calvin cycle`), `Yaad rakh` mnemonic, `Trap` (`Calvin cycle light pe nahi chalta, woh stroma mein hota hai.`), `Quick recall` chips and tap hint `Chit pe tick karke revise karo`.
- 1-page visual demo: viewer chrome `1-page visual · NiNi style`, title `Newton ke 3 Laws, ek page mein`, `Download` chip, poster header `Newton ke 3 Laws` + `One page · Bas itna`, big idea `Force hai toh change hai. Force nahi toh same, same, same.`, law cards (`Inertia`, `F = m a`, `Action = Reaction`), trap `Trap: action aur reaction alag cheezon pe lagte hain.`, hint `Law pe tap karke highlight karo`.
- Flashcards demo: `Flashcards · 8 cards · Physics`, title `Newton Laws: Flip Deck`, `1 / 3` pill, card faces `Sawaal` / `Jawaab` with tag + hint (`Aalsi cheez aalsi rehti hai.`), controls `Palat de` / `Sawaal wapas`, `Phir se`, `Yaad hai`, feedback `Yaad ho gaya!` / `Ek aur baar dekhenge.`, hint `Card pe tap karke palat`.
- Tools bento: CTAs `Live preview mein poochh`, `Preview mein quiz do`, `Ek round khelo`, `Chit preview kholo`, `Visual preview kholo`, `Deck palat ke dekh`; flashcards card `Flashcards jo yaad karwa dein` with `8 cards · Physics` meta; ladder label `NiNi Ladder` with steps `Seedhi baat · Desi analogy · Yaad rakh · Check question`; live note `Kisi bhi tool ko upar demo window mein live try kar sakta hai.`; mock tags `Cheat sheet · compact`, `Visual · 16:9`, timer `02:14`, bars `Concept · Trap · Speed`.
- Section voice: statement `Doubt poochho. NiNi samjhati hai. Tu samajh jaata hai. Exam mein yaad aata hai.`; tools `Ek buddy, pura study kit.` with tool avatars labelled `Sharma Ji`, `Jugaadu Senior`, `Dadi Maa`, `Filmy`; teachers `Ek se chhe teachers. Mood ke hisaab se chun le.` with `Apna teacher bhi bana sakta hai.` → `Characters studio kholo`; audience `Sirf school walon ke liye nahi.`; modes `Type kare, photo khinche ya PDF phenke.` with mock copy `Photosynthesis simple mein?` + `NiNi` / `M · Medium Masala`, `Photo` + `doubt.jpg` + `Question padh liya`, `Mera Stash` + `3 folders` + folder breadcrumb `Exam prep › Physics › Newton notes` + `3 files · 12 pages` + `newton-notes.pdf` + `ready`; privacy `Tera data, tere device pe.` with `₹0 / 2 / 1` stats (no paywall, Google/email login routes, one device), `NiNi` guarding the `Local-first` panel (row `Login · Auth0 · Google ya email`), and the `Data ka rasta` flow (`Tere browser mein` chips `Chats`, `Notes`, `Progress`, `Settings` → `AI provider`, `Sirf request ke waqt`, `Wahan store nahi hota.`); steps `60 second ka intro, phir seedha padhai.` with Kota tip `Pehle concept clear, phir PYQ. Trap yahan hai, dhyaan se.`; FAQ `Jo sab poochte hain.` with signup answer `Haan, ek baar login karna padta hai, Google ya email se. Login Auth0 sambhalta hai, password app kabhi nahi dekhta. Uske baad app tere browser mein chalti hai aur har account ka data alag rehta hai.` and data answer naming Auth0 plus per-account local data, with NiNi sticky `Aur sawaal? Main yahin hoon, poochh le.`; final CTA `Aaj ka doubt, NiNi ke saath clear.` with `NiNi aur 5 teachers tere intezaar mein` as an animated roster of all six personas.
- FAQ accordion wording: `Kya ye sirf school students ke liye hai?`, `Quiz aur mini game kaise banate hain?` with answer `Chat ke tools menu se ya upar Quiz le mera button se bana le. Quiz full-screen exam tab mein khulta hai aur report card deta hai. Mini game mobile ya desktop ke hisaab se banta hai. Flashcards bhi usi tools menu se ban jaate hain.` (kept in sync with JSON-LD).
- All landing strings live in `copy.landing` (`src/copy/index.ts`).
- Settings › About creator block: `Banaya kisne` / `Creator` / `Gautam Vhavle ne banaya` / `Idea, design aur code sab Gautam ka. Feedback ho ya sirf hello bolna ho, website pe milo.` with `gautamvhavle.xyz` and `GitHub pe star do` buttons.

### Login (`/login`)
- Entry page for guests: headline `Copy kholne se pehle, ek chhota login` (`login` on a highlighter swipe); subtitle `Google se ek tap, ya email se. Tera data tere browser mein hi rahega.`; trust chips `Free` · `Data tere device pe` · `Google ya email`; Google button `Google se aage badho`; divider `ya email se`; email label `Email`, placeholder `naam@example.com`, invalid `Email thoda theek karke daal, jaise naam@site.com.`, note `Password Auth0 ke secure page pe lagega.`, submit `Email se aage badho`; signup line `Pehli baar yahan?` + `Naya account bana`; `Ghar wapas`; redirecting `Login khol rahe hain…`.
- Pending redirecting line pool (`copy.auth.experience.redirecting`, plain first): `Copy khul rahe hain…` · `Ek second, tera desk set kar rahe hain…` · `Chai garam hai, copy khulne wali hai…`. Shown inline under the active action while Auth0 opens.
- Loading desk lines (`copy.auth.experience.loadingLines`, plain first, rotated in `AuthLoading`; Seedha holds the first line): `Copy khul rahe hain…` · `Tera desk set kar rahe hain…` · `Page palat rahe hain…`.
- States: error paper note `Login mein dikkat aayi` + `Phir se try kar. Phir bhi na ho toh page refresh kar de.`; full-screen loading desk scene `Ek second, tera study desk set kar rahe hain.` with the rotating loading lines above, status `Login check ho raha hai` (callback: `Login confirm ho raha hai…`); missing build config `Login abhi configure nahi hai` + env names + `Landing page pe jao`.
- Profile menu account: label `Account`, signed-in email (or `Email available nahi`), `Log out` (`Log out ho raha hai…`). API 401 copy: `Login karna padega. Phir se sign in karke try kar.`

### Composer placeholder (deterministic, soul-aware)
- Default: Apna doubt likh…
- With a scary subject: {subject} se darr lagta hai? Yahin likh, saath mein nipatenge.

### Composer hints & send states
- Desktop-only hint row (composer empty + focused, fine pointer, hidden on touch via `useTouchPrimary`, where Enter stays a newline): `Enter bhejo` · `Shift+Enter nayi line` (`copy.composer.hints.enterSend` / `shiftEnter`). When Enter-to-send is off on desktop: `Enter nayi line` · `Bhejne ke liye Bhej de dabao` (`copy.composer.hints.enterNewline` / `buttonSend`).
- Send button states: idle `Bhej de` (`copy.chat.send`), pending spinner (`aria-busy`), streaming `Bas kar` (`copy.chat.stop`); the label swaps with the state and the button stays 44 px. Press scale is visual only; `haptic('tap')` fires once in `MessageList` when the new user turn mounts.

### Chat scroll & turn entrance
- Jump-to-latest paper tab (`MessageScrollerButton`, visible only when there is newer content below): lucide `ArrowDownIcon` + visible label `Naya jawab` (`copy.chat.jumpToLatest`), accessible name `Naya jawab, naye message pe jao` (`copy.chat.jumpToLatestAria`, keeps the visible label first). No unread counter or dot: the Message Scroller API exposes only scrollable edges (`start` / `end`), never a message count, so none is invented.
- Message entrance: the user note keeps its slap; a new assistant sheet settles with opacity + 6px rise once on mount for new turns only. History on thread load, streamed tokens and scrolling never re-animate. Reduced motion: instant.
- Kitchen sink labels (`copy.kitchen`): `scrollTitle` `Chat scroll, edge fades & turn entrance` · `scrollDescription` as above · `scrollThreadLabel` `60-message thread, scroll fades + paper jump tab (scroll up)` · `scrollNewTurn` `Naya turn bhejo` · `scrollReset` `Thread reset kar` · `scrollNewUser` `Entropy aur free expansion mein exact farq kya hai?` · `scrollNewAnswer` · `scrollFadeNote`.

### Turn chrome, message actions & thread markers
- Action labels (`copy.chat.actions`, also aliased by the existing `copy.chat.copyReply` / `copyMessage` / `copied` / `edit` / `retry` / `replyActions` / `rewind` keys so older consumers keep working): group aria `Message ke actions` (`groupAria`), `Reply copy kar` (`copyReply`), `Message copy kar` (`copyMessage`), `Copy ho gaya` (`copied`), `Phir se try kar` (`retry`), `Badal de` (`edit`), `Reply ke options` (`more`), `Yahan tak wapas chal` (`rewind`).
- Turn header: assistant name in the display font (`font-display text-base`), character role in Kalam (`font-hand text-xs`; built-ins reuse `copy.landing.teachers.roles`, custom characters fall back to `persona.tagline`), timestamp reveals on fine-pointer hover or focus-within and stays visible on touch; the time element carries the full date in `title`.
- Message actions: Copy and Retry (assistant) and Copy and Edit (user) reveal on fine-pointer hover/focus-within and stay always visible on touch, with 44 px touch targets, clear icons, aria labels and tooltips. Copy swaps the icon to a tick and updates a hidden polite `role="status"` (`Copy ho gaya`) without changing the clipboard write or its 2 s reset. Retry appears only when `onRegenerate` exists (disabled while streaming); Edit only when `onEdit` exists and text is present.
- User sticky note: washi-tape accent (`StickyNote accent="tape"`, `bg-hl-3/80`, `border-foreground/25`, decorative `aria-hidden`), slap motion on new sends only (unchanged outer `presets.slap`), subtle Kalam timestamp, attachments keep their placement and full text wraps with no truncation.
- Thread markers: notebook margin annotations (short dashed rule on each side, 24 px highlighter-tinted icon tile, Kalam text in a paper slip) for `compaction`, `character-switch`, `level-switch`, `quiz-done` and `rewind`. Marker copy and kinds are unchanged. Historical markers render static and never carry `role="status"`; a marker inserted during this mount session fades in once (`presets.fadeSwap`) and `MessageList` announces its text once through one hidden polite live region (`data-slot="thread-marker-status"`).
- Kitchen sink labels (`copy.kitchen`): `turnChromeTitle` `Turn chrome, actions & margin markers` · `turnChromeDescription` as above · `turnChromeAssistantLabel` · `turnChromeUserLabel` · `turnChromeNarrowLabel` · `turnChromeUserLong` · `turnChromeAssistantReply` · `turnChromeEditorNote` · `turnChromeEditToast` · `turnChromeRetryToast` · `turnChromeMarkerHistoryLabel` `Thread markers: historical silent on load, naya marker fade + ek polite announce` · `turnChromeAddMarker` `Naya marker daalo` · `turnChromeResetMarkers` `Markers reset kar` · `turnChromeMarkerNote` · `turnChromeMarkerAnswer`.

### Reply markdown (`Markdown`)
- Table scroll region accessible name: `Table, side mein scroll kar` (`copy.markdown.tableScroll`).
- Kitchen sink labels (`copy.kitchen`): `markdownTitle` `Reply markdown, rough copy pages` · `markdownDescription` as above · `markdownSampleLabel` `Full mixed reply: headings, lists, quotes, table, math, code, mermaid, image, details`.

### Composer attachments & drop overlay
- Drop overlay (`copy.composer.dropOverlay`): headline pool plain first, read via `pickLine(..., 'drop-overlay:{tone}')`: `File yahan chhod de.` (plain / Seedha) · `Chhod de, main utha lungi.` (Masti). Secondary hint `Photo, PDF ya document yahan chhod de` (`copy.composer.dropOverlay.hint`). Paper sheet with dashed border and lucide `FileDownIcon`, no raw emoji.
- Attachment chips reuse `copy.attachments.*`: ready check screen-reader label `Taiyaar` (`readyState`), kind extensions `PDF` / `DOCX` / `TXT` (`extension`), existing compress/extract/pages/size/truncation/error copy, and the scan CTA. Paste toast (`copy.attachments.pasteToast`): `Paste ho gaya, bhej de`.

### Composer tools, attach & pickers
- Tools menu (`copy.composer.tools`, lazy `ToolsMenu`): menu aria-label `Chat ke tools`; two labelled groups: **Practice** (`Practice`) with existing labels and hints for `Is chat ka quiz`, `Flashcards banao`, `Mini game banao`, `Cheat sheet banao` and `1-page visual banao` (order Quiz, Flashcard, Mini game, Cheat sheet, Visual), and `Aane wala hai` (`Aane wala hai`) holding the existing **Live Game** placeholder with its `Jald` shortcut chip (`soonTag`) and toast `Live Game jald aa raha hai. Tab tak is chat ka quiz le le.`. Each row is a 44 px menu item with a 36 px token-coloured paper icon tile (`bg-hl-1` / `bg-hl-2` / `bg-hl-3` with `text-hl-ink`, `bg-sticky` with `text-foreground`, `bg-secondary` with `text-secondary-foreground`), label and Kalam hint. Attachment actions stay in the attach menu, never duplicated here.
- Attach menu (`copy.composer.attach`, lazy `AttachMenu`): header `Kya attach karna hai?`; same tile + label + hint row grammar in unchanged order: `Photo khinch` (CameraIcon, hint `Camera se abhi ki photo`) · `Gallery se` (ImagesIcon, hint `Gallery se photo chuno`) · `Document` (FileTextIcon, hint `PDF, DOCX ya TXT file`) · `Stash se` (LibraryBigIcon, hint `Mera Stash se pehle se saved file`).
- Character picker (`copy.composer.persona`, `PersonaPicker` + phone `MobileCharacterTierPicker`): menu aria-label `Character chuno`; two radio groups from the existing persona lists: `Built-in` (`Built-in`) and `Mere characters` (`Mere characters`, live from Dexie); rows show the live animated 44 px avatar, name, `Custom` badge for custom characters, 0-5 roast meter (`Roast meter ...`) and a one-line vibe tagline truncated with the full line in `title`; empty custom group shows `Abhi koi apna character nahi.`; selected row keeps the radio tick; bottom row `Naya character bana` (`Naya character bana`, aria `Naya character bana, Characters studio khol`) stays a `/characters` link; content caps at `min(34rem, available height)` and scrolls inside. Phone combined chip keeps both radio groups with the level section labelled `Level chuno`.
- Level picker (`copy.composer.tier`, `copy.tiers.hints`, `TierPicker`): rows show a 28 px size letter tile (`S` / `M` / `L` / `XL` / `XXL`, `bg-hl-1 text-hl-ink`), Hinglish name, a concrete one-line hint and the photo indicator: `Sabse tez aur halka: chhote doubts, jaldi jawab.` (Chhota Recharge) · `Balanced: roz ki padhai ka default.` (Medium Masala) · `Gehra: lambe chapters, detailed jawab.` (Bada Packet) · `Exam depth: topper mode, traps aur shortcuts.` (Topper Mode) · `Sabse gehra: poora syllabus, teach mode ke saath.` (Baahubali Brain). Photo-capable levels show `EyeIcon` with sr-only `Photo support`; the rest show `Photo nahi (sirf text)`. No model names, no raw emoji; rows stay 44 px and the menu scrolls if it grows.
- Kitchen sink labels (`copy.kitchen`): `pickersTitle` `Character & level pickers, Model Selector menus` · `pickersDescription` as above · `pickerPersonaLabel` `Character picker, grouped Built-in + Mere characters, live avatars` · `pickerTierLabel` `Level picker, size letter + Hinglish name + concrete hint` · `menuToolsLabel` `Tools menu, Practice + Aane wala hai` · `menuAttachLabel` `Attach menu, same row grammar` · `menuPickLog` `Menu pick: {item}`.

### Thinking labels (per character; while reasoning streams)
- NiNi 🦉: Dimaag chal raha hai… · Ullu mode on… · Notes palat rahi hoon… · Jawab draft kar rahi hoon… · Tere liye jawab taiyaar kar rahi hoon… · Chai ghol ke jawab likh rahi hoon…
- Sharma Ji Ka Beta 🤓: Calculating… obviously correctly · Rank 1 wala dimaag load ho raha hai…
- Kota Wale Bhaiya 🧑‍🏫: Board pe likh raha hoon… · PYQ yaad kar raha hoon…
- Dadi Maa 👵: Chashma dhoondh rahi hoon… · Kahani yaad aa rahi hai…
- Jugaadu Senior 😎: Shortcut dhoondh raha hoon… · Seniors ka secret khol raha hoon…
- Filmy Director 🎬: Scene set ho raha hai… · Lights… camera…
- Done: Soch liya ({s}s) · {s} second ka gyaan
- Every pool keeps its plain, joke-free line at index 0 (`Soch rahi hoon…`, `Soch raha hoon…`); Seedha holds pool[0] in the thinking row. The welcome/first-reply wait rotates this pool with a fade swap and needs no welcome-specific detection.
- Thinking row (`PendingTurn`): rotates the character pool with `presets.fadeSwap`; Seedha holds `pool[0]`; the visible label truncates with the full line in `title`. After 4 s a quiet elapsed indicator (`copy.chat.thinkingElapsed`, `{s}s`) fades in, and after 12 s a calm plain-first reassurance line appears (`copy.chat.thinkingReassurance`): `Ek second, dhyaan se soch rahi hoon…` · `Thoda intezaar, jawab ban raha hai…` (Seedha holds the first line). One sr-only `role="status"` announces `copy.chat.thinking` once per turn, never per second; no fake percentage.
- Reasoning line (`copy.chat.reasoning`): label `Dimaag ka raasta` in Kalam; done timing `{s}s` (`copy.chat.reasoning.seconds`). The done pool above stays in the deck for pools that read it.
- WorkTrace checklist (`copy.chat.workTrace`): aria label `Kaam ki checklist`; summary pool plain first `Kaam ki list` · `Kaam ki list, dimaag ghis ke`; subtle step count `{n} step`. Existing sources and memory copy keep their counts: `Tere notes se {n} jagah padha` (`copy.trace.sources`) · `Teri {n} yaadein yaad ki` (`copy.trace.memory`).
- Waiting theatre kitchen labels (`copy.kitchen`): `waitingTitle` `Waiting theatre, thinking row, reasoning & work checklist` · `waitingDescription` as above · `waitingRowLabel` `Thinking row, ruled sheet + pencil scribble (4s elapsed, 12s reassurance)` · `waitingReasoningRunningLabel` `Reasoning line, running with text` · `waitingReasoningDoneLabel` `Reasoning line, done with timing` · `waitingChecklistRunningLabel` `WorkTrace checklist, running and open` · `waitingChecklistDoneLabel` `WorkTrace checklist, done with count`.

### Feedback stamps
- Labels (plain, fixed): Samajh aa gaya 😎 · Thoda simple karo 🥲 · Bouncer gaya 💀
- Toast after *Samajh aa gaya*: Ek aur concept ka khatam tata bye bye. · Dekha? Itna bhi mushkil nahi tha. · +5 Dimaag Points. Sharma ji ko mat batana.
- Toast after *Bouncer gaya*: Koi na, ab ekdum shuru se. · Galti concept ki hai, teri nahi. · Rewind kar raha hoon…
- Pressed stamp stays visually inked (slight rotation, ink ring, ink dot) while the 300 ms ink-ring/splat fade plays; pressing the same stamp again keeps the exact same flow and single `haptic('success')` from `Stamp`. Got-it adds a quiet `celebrate('win')` ink tick at the stamp position only when reduced motion is off and no other celebration is active; existing toasts stay unchanged.
- Re-explain bridge (`copy.chat.bridge`): simpler `Aur simple karke samjhati hoon…` · bouncer `Rewind: ekdum shuru se.`. Shown transiently above the follow-up explanation turn after *Thoda simple karo* / *Bouncer gaya*, announced politely once, removed when the new reply completes; plain in Seedha and never a persisted thread marker.
- Kitchen sink labels (`copy.kitchen`): `feedbackTitle` `Feedback stamps, got it, simpler, lost` · `feedbackDescription` as above · `feedbackInteractiveLabel` `Interactive, stamp dabao, pressed state aur toast dekho` · `feedbackPressedLabel` `Pressed state, Samajh aa gaya 😎 selected (inked ring + dot)` · `feedbackUnpressedLabel` `Unpressed state, koi stamp selected nahi` · `feedbackLatestLabel` `Latest reply, animateIn on: pop stagger 40 ms` · `feedbackHistoricalLabel` `Historical reply, animateIn off: mount pe koi pop nahi` · `feedbackReplayLabel` `Pop phir se dikhao` · `feedbackBridgeLabel` `Bridge label, follow-up explanation ke upar` · `feedbackBridgeNote` · `feedbackBridgePreviewLabel` · `feedbackBridgeShowLabel` `Bridge dikhao` · `feedbackBridgeHideLabel` `Bridge hatao` · `feedbackBridgeSampleReply`.

### Mastery cue
- Pill (`copy.chat.masteryCue`): `Mastery: {concept} ab {status}` using existing `copy.progress.masteryStatus` labels (`Shaky` / `Learning` / `Solid`). Visible parts `prefix` `Mastery:` and `statusSuffix` `ab {status}`; `aria` `{label}. Progress kholo.`; link `title` `Progress khol`.
- Shown under the latest reply's stamps only when a tracked concept's status changes while that reply is on screen (got-it stamp or quiz completion), read-only from `db.concepts`; auto-fades after ~6 s (paused on hover, focus or hidden tab), announces politely once, links to `/progress`. Never on thread load, never when gamification is off or no concept matches; no new concept writes.
- Kitchen sink labels (`copy.kitchen`): `masteryCueTitle` `Live mastery cue, status change under reply` · `masteryCueDescription` `Forced-prop mastery cue previews: highlighter pill under the reply stamps, mastery status colours, 6 s auto-fade replay and the long-concept 320 px frame. Live chat shows it only when gamification is on and a tracked concept status changes after mount.` · `masteryCueForcedLabel` `Forced props: Learning / Solid / Shaky status colours` · `masteryCueAutoFadeLabel` `6 s auto-fade (focus, hover ya hidden tab pe pause)` · `masteryCueReplayLabel` `Cue phir se dikhao` · `masteryCueLongLabel` `Long concept name, 320 px frame` · `masteryCueNote` · `masteryCueSampleConcept` `Light reaction` · `masteryCueLongConcept`.

### Suggestions header & idle nudges
- Suggestions appear only under an assistant reply, never in a brand-new empty chat.
- Header: Aage kya? · Ye bhi pooch sakta hai:
- Follow-up rail (`SuggestionChips`): only under the latest completed (non-interrupted, non-streaming) reply. Paper tabs (`Button variant="tab"`, 44 px min height, `bg-sticky` with a subtle `hl-1/60` highlighter edge) sit in a `scroll-fade-x` horizontal row with native swipe/trackpad/wheel scroll; long Hinglish wraps to two lines inside `max-w-64` (`line-clamp-2`, full text in `title`). A small `ArrowUpRightIcon` appears on press; Tab reaches every chip and Enter/Space sends the same text via `onSelect`. New-reply chips stagger in at 30 ms (max 6; reduced motion fades only); historical suggestions mount static. Trailing *Quiz le mera* (`copy.quiz.launcherTitle`) is the primary chip with a lucide `GraduationCapIcon`; got-it keeps the `quizHighlight` ring (`hl-1` tokens) and pulse gated on reduced motion and opens the same quiz launcher. Header stays `Aage kya?` / `Ye bhi pooch sakta hai:` via `pickLine` (plain-first).
- Suggestion rail kitchen labels (`copy.kitchen`): `followupsTitle` `Suggestion chips, Dimaag meter & markers` · `followupsDescription` `Follow-up paper tabs in a scroll-fade row with 30 ms stagger (max 6), two-line Hinglish wrap, the primary Quiz le mera chip with highlight ring, Dimaag meter bands, Checkpoint markers and the assistant ⋯ rewind menu.` · `suggestionsDemoLabel` `Normal rail: paper tabs, arrow on press, Quiz le mera trailing chip` · `suggestionsWrapLabel` `Lambi Hinglish suggestions, 320 px frame mein do lines tak wrap` · `suggestionsHighlightLabel` `Quiz highlight: ring + pulse (reduced motion mein sirf ring)` · `suggestionPicked` `Suggestion tap: {text}` · `suggestionQuizPicked` `Quiz le mera tap: quiz launcher khulega`. Long sample strings live in `copy.kitchen.suggestionsLong`.
- Idle nudges (after a reply, 25 s idle): Kya hua, dimaag ka WiFi disconnect? Ye pooch: · Chup kyun ho gaye? Exam bhi aise hi chup ho jaayega kya? · Scroll karne aaye the, padhne lag gaye. Proud. Ab ye try kar: · {name}, ek aur sawaal aur phir chai break. Deal?
- Nudge UI (`copy.nudges.ui`): `mascotAlt` `NiNi jhaank rahi hai, trick ke liye tap kar` · `tapHint` `Tap se bhej de` · `dismiss` `Nudge band kar` · `status` `Naya nudge: {text}`. The sticky note is one tap-to-send button with the hint line inside; the 44 px close button is labelled `Nudge band kar`. Timing, max 2 per thread per session and `pickNudge` are unchanged; the note waits while the single floating slot is held by another ritual note.
- Kitchen sink labels (`copy.kitchen`): `nudgeTitle` `Idle nudge, peeking NiNi & sticky note` · `nudgeDescription` `Reply ke baad 25 s idle → NiNi composer edge se peek karti hai + suggestion sticky note. Tap se bhej, × se band; max 2 per thread per session. Ek hi floating note slot hai, Chai break isi slot ko share karega. Naye khali chat pe koi nudge nahi.` · `nudgeSampleLabel` `Sample nudge, Physics wali soul ke saath` · `nudgeLongLabel` `Long Hinglish suggestion, wrap check` · `nudgeLongSample` `Is topic ka ek chhota example try kar, phir bata kaunsa step sabse zyada confusing laga. Main wahi step ekdum simple shabdon mein dobara samjha dungi, aur ek chhota check sawaal bhi poochh lungi.` · `nudgeFloatLabel` `Floating note slot, composer edge ke upar` · `nudgeComposerMock` `Composer edge yahan se shuru hota hai` · `nudgeSlotNote` `Ek hi floating note slot: Idle nudge ya Chai break, dono ek saath kabhi nahi.` · `nudgeSampleToast` · `nudgeDismissToast`.

### Memory
- Saved note: pinned sticky note (washi accent, `bg-sticky`, `shadow-ink`) with `🧠 Yaad rakh liya: {text}`; up to 3 notes visible, extra memories collapse to `aur {n}` (`copy.memory.more`). Updated/removed entries stay quiet highlighter summary rows.
- Undo: Bhool ja (44 px); failure toast `Yaad delete nahi hui. Phir se try kar.` (`copy.memory.undoFailed`) and no pretend success.
- After undo: Bhool gaya. Main bhi bhool jaata hoon, exam ke din tere jaise.
- Expanded chip link: `Saari yaadein` (`copy.memory.allLink`, aria `Saari yaadein, settings mein khol`) → `/settings/memory`.
- Motion: new chips slide up + fade with 40 ms stagger (`animateIn` only; historical static), reduced motion fades only; one polite live region announces added notes once; the 4 s auto-collapse pauses on hover, focus-within, pending undo or hidden tab and never collapses while hidden.
- Paused banner: Yaadein band hain. Main goldfish mode mein hoon. 🐟
- Empty memory: Abhi kuch yaad nahi. Thoda baat kar, dost ban jayenge.
- Kitchen sink labels (`copy.kitchen`): `memoryTitle` `Pinned memory notes & WorkTrace MemoryLine` · `memoryChipLabel` `Naya chip (animateIn on): pinned notes, summaries, Saari yaadein link` · `memoryChipOverflowLabel` `4 added: max 3 notes + aur 1` · `memoryChipStaticLabel` `Historical chip (animateIn off): mount pe koi slide ya announcement nahi` · `memoryChipLongLabel` `Lambi yaad, 320 px frame mein wrap` · `memoryLongNote`.

### Sources tray & citations (`SourcesLine`, `[S1]` chips)
- Tray label: `Kitab ke page` (`copy.chat.sources.label`); the count pool stays `Tere notes se {n} jagah padha` (`copy.trace.sources`).
- Source chip accessible name: `Source {ref}: {title}, note kholo` (`copy.chat.sources.chipAria`, `{title}` = doc name + page/section). Every chip opens the existing source preview sheet (or the `onOpenSource` seam).
- `[S1]` Inline Citation aria stays `Source {ref}: {title}` (`copy.markdown.citationAria`); the hover/focus/tap card shows the ref, doc name, page/section pill and the chunk snippet, falling back to `copy.trace.sourceSnippetMissing`.
- Kitchen sink labels (`copy.kitchen`): `sourcesTrayLabel` `Kitab ke page tray: desktop khula, phone compact` · `sourcesCompactLabel` `Kitab ke page tray: compact (tap se khule)` · `sourcesLongLabel` `Long doc name, section aur snippet, 320 px frame` · `sourcesCitationLabel` `Inline citations: highlighter chips, [S9] aur code literal`.

### Dimaag meter (Context)
- Chip: `BrainIcon` + `Dimaag` (label hidden on phones) + `{percent}%`; aria `Dimaag meter: {percent}% bhara, detail khol` (`copy.chat.context.aria`). No emoji icon.
- Popover: title `Dimaag meter`, plain explainer `Is chat ki baatein dimaag mein kitni jagah le rahi hain, woh yahan dikhta hai.` (`explainer`), token row `Kitni jagah bhari` (`usedLabel`) + `{used} / {limit} token` (`tokens`), band-tinted Progress bar (hl-3 low, hl-1 mid, hl-2 high) with 50% and 80% ticks (`thresholdMid`, `thresholdHigh`).
- Band labels: `Halka` · `Bhar raha` · `Full` (`copy.chat.context.band`).
- < 50%: Dimaag fresh hai. Aur pooch.
- 50-80%: Dimaag thoda bhar raha hai. Koi tension nahi, main sambhaal lunga.
- > 80%: Dimaag full! Purani baatein notes mein likh raha hoon taaki kuch na bhoole.
- High band adds `80% ke baad kya hota hai` (`compactionTitle`) + `Lambi chat mein purani baatein notes mein save hoti rehti hain, isliye continuity bani rehti hai.` (`compactionNote`).
- Kitchen sink label (`copy.kitchen`): `contextDemoLabel` `Dimaag meter: low, mid, high bands (hover, focus ya tap pe popover)`.

### Thread markers
- Strings unchanged (compaction carries the 📒 in the pool): compaction `📒 Purani baatein notes mein likh li, ab dimaag halka hai` · character switch `{character} ne class le li hai` · level switch `Level badal gaya, ab naye mode mein jawab milega` · quiz done `Quiz khatam: {score}/{total}. {rankLine}` · rewind `Yahan tak wapas aa gaye. Time travel complete.`
- Markers are presentational notebook-margin annotations; `MessageList` owns one hidden polite `role="status"` (`data-slot="thread-marker-status"`) so only markers inserted during the current mount announce once and historical markers stay silent on load.

### Sidebar & time-of-day greetings (chat empty eyebrow)
- Pools live in `copy.time.greetings`, plain first per bucket: 05-11 `Good morning, {name}. Chai pe charcha?` · `Subah subah padhai? Kaun ho tum.`
- 11-17: `Dopahar ka samay hai. Kya padhna hai?` · `Dopahar ki neend se ladte hue? Respect.`
- 17-22: `Shaam ho gayi. Kya padhna hai?` · `Shaam ho gayi, syllabus abhi bhi wahi hai.`
- 22-02: `Raat ka padhai mode.` · `Raat ka padhai mode. Ullu bhi impressed hai. 🦉`
- 02-05: `Raat ke {time} baje? Chalo padhai karte hain.` · `Raat ke {time} baje? Ya toh topper ho ya kal exam hai.`
- The chat empty state renders one as the Kalam eyebrow above the welcome title via `pickLine(copy.time.greetings[timeOfDay()], bucket, { name, time })`; a missing soul name falls back to `copy.rituals.greetingFallbackName` (`Dost`), so every first line works in Seedha mode.
- Naya chat button: Naya chat (desktop tooltip adds `{keys} palette se bhi`, `copy.sidebar.newChatShortcut`; keys come from `copy.shortcuts.keys.palette`) · Search: Doubt ya chat dhoondh… (`copy.command.trigger`; tooltip adds the same `{keys}`) · Pinned header: Dil ke kareeb · Folders: Folders (button: Naya folder) · Chats: Chats (buckets: Aaj / Kal / Is hafte / Pehle)
- Profile menu account header: existing `copy.auth.account.label` (`Account`), email or `copy.auth.account.fallbackEmail`, group label `copy.auth.account.signedIn` (`Is account se logged in`); **Log out** uses the destructive row styling, no copy change.
- Folder dialog: Naya folder · Folder badal · Icon chun (Icons / Emoji tabs) · Mix kar de · Rang chun (Peela, Gulabi, Hara, Neela, Narangi, Firozi, Baingani) · Folder bana de
- Corner labels: Dil ke kareeb · Folders · Chats · Aaj · Kal · Is hafte · Pehle

### Command palette ("Doubt launcher")
- Trigger: sidebar search row `Doubt ya chat dhoondh…` (`copy.command.trigger`; tooltip adds the palette shortcut) and `⌘K` / `Ctrl K`; the palette opens with the input focused.
- Title and description (dialog accessible name and phone drawer header): `Doubt launcher` · `Chats, folders aur quick actions, sab ek jagah.`
- Input placeholder `Doubt, chat ya folder dhoondh…` (aria `Chats, folders aur actions dhoondho`).
- Group labels (Kalam): `Quick actions` · `Recent chats` · `Folders` · `Naya chat shuru kar` (folder new-chat group; items reuse `copy.folders.newChatIn` = `{name} mein naya chat`).
- Quick action tiles reuse existing labels: Naya chat · Settings · Progress · Mera Stash · Flashcards · Characters · Mini games · Cheat sheets · Visualisations · Saari chats.
- Recent chats: character avatar (fallback NiNi), title (pending shimmer on "Naya chat"), pin marker with sr-only `Pin kiya hua` (`copy.sidebar.thread.pinnedBadge`), and relative time from `copy.chats.ago` (`abhi`, `2 min pehle`, `3 ghante pehle`, …).
- Empty state: NiNi peeking + `Kuch nahi mila. Shayad tune wo chat kabhi kiya hi nahi?` (`copy.empty.searchNoResults`) + action tile `Naya chat shuru kar` (`copy.command.emptyAction`).
- Result count live region (`role="status"`, polite): `Koi result nahi mila` · `Ek result mila` · `{count} results mile`.
- Footer key legend (desktop only, hidden on touch; `copy.command.legend`): `↑` `↓` Ghoom · `↵` Khol · `Esc` Band kar.

### Shortcuts sheet
- Titles: Keyboard shortcuts (desktop) · Tap shortcuts (phone and tablet). Description: Tere device ke hisaab se sirf kaam ke shortcuts.
- Platform badge and lead: Mac (`⌘ = Command key.`) · Windows / Linux (`Ctrl = Control key.`) · Tablet / Phone (`Keyboard ki zaroorat nahi, sirf tap aur swipe.`).
- Desktop groups: Kahin bhi (Search aur command palette, Sidebar khol ya band kar, Settings khol, Shortcuts panel khol ya band kar) · Palette aur menu (Results mein upar-neeche ghoom, Result khol, Menu, dialog ya sheet band kar) · Chat (Message bhej, Nayi line) · Quiz (Option chuno, Hint lo, Agla sawaal, Cheater Buddy chhupa (teacher aane pe)).
- Touch groups: Tap aur swipe (Sidebar kholne ke liye upar wala sidebar button, Menu/dialog/sheet band karne ke liye bahar tap, Neeche wali sheet band karne ke liye handle se neeche swipe, NiNi ke logo ya avatar pe tap) · Chat aur quiz (send button dabao, Nayi line ke liye Enter, option card pe tap, Teacher aaye toh “Chhupa le” dabao).
- Footer: desktop hint `Esc se band kar` (`copy.shortcuts.keys.escape` + `copy.shortcuts.footer.closeHint`) · touch note `Phone aur tablet ke apne shortcuts hote hain.` (`copy.shortcuts.footer.touchNote`).

### Empty states
- New chat welcome (personalised from the soul, never random): {name}, aaj kya clear karte hain? · {name}, {goal} ka scene kya hai? · {name}, aaj kya explore karein? · {name}, kaam ke beech 5 minute nikale?
- Desk empty state: time-of-day greeting eyebrow (Kalam, above the welcome title), live NiNi on paper/sticky props, then the deterministic welcome headline/description and profile chips. A `DeskNote` daily sticky and a thin `ExamCountdown` pencil ribbon sit below the chips; the continue card and skipped-intro card stay as before.
- Empty chat helper: Neeche apna doubt ya topic likh, ya Stash se file bhej. Profile chips show stage, focus, darr/boss and analogies. No starter suggestion cards in an empty chat.
- Library: Stash khaali hai. PDF daal, main padh lunga — tu chill kar. 📄
- Characters (no customs): Apna khud ka teacher bana. Gussa kam, mazaa zyada.
- Progress (new): Abhi toh paudha hai. Roz thoda paani (padhai) daal. 🌱
- Search no results: Kuch nahi mila. Shayad tune wo chat kabhi kiya hi nahi?
- 404 route: Ye page syllabus mein nahi hai. Ghar chal. · Buttons: Ghar chal (home) · Chat kholo (chat)

### Desk rituals (`copy.rituals`)
- Desk note (`copy.rituals.deskNoteLabel` + `deskNotes`, plain first, deterministic per local date via `localDateKey()`): label `Aaj ka desk note` · `Ek chhota doubt, ek badi clarity.` · `Aaj ek concept pakka karte hain.` · `Exam se pehle gyaan, exam ke baad bhi gyaan.` · `Chai, copy aur thoda dimaag.` No dismiss; Seedha holds the first line.
- Greeting fallback (`copy.rituals.greetingFallbackName`): `Dost` when the soul has no name (guest chat).
- Exam countdown (`copy.rituals.examCountdown`): `Exam: {date} · {days} din baaki` · `{goal} · Exam: {date} · {days} din baaki` · `Aaj exam hai. Bas itna yaad rakh.` · `{goal} · Aaj exam hai. Bas itna yaad rakh.` Hidden when the date is missing, invalid or past; a month-only soul date (`YYYY-MM`) counts to the last day of that month.

### Loading lines
- Doc extraction: Padh raha hoon… p.{n}/{total} · Ye PDF toh lamba hai, ruk…
- Quiz generation: Trap questions bana raha hoon 😈 · Options ko confusing bana raha hoon… · Sharma ji se sawaal mangwa raha hoon…
- Title pending: shimmer on "Naya chat"
- Generic skeleton aria-label: Load ho raha hai
- Chat load skeleton (`ChatSkeleton`, both variants): the root keeps `role="status"`, `aria-busy="true"` and `aria-label` `Load ho raha hai`; the thread shape mirrors the welcome first turn (tilted sticky note on the right, avatar and ruled sheet), the empty shape mirrors NiNi's desk (paper props, greeting, headline, description, chips, exam ribbon, desk note and continue card), and loaded content fades in with opacity only (instant under reduced motion). Kitchen sink labels (`copy.kitchen`): `chatSkeletonLabel` `Chat skeleton, thread shape (sticky note + ruled sheet)` · `chatEmptySkeletonLabel` `Chat skeleton, empty desk shape (props + desk note + continue card)`.
- Route loading (`copy.empty.loading.routeLines`, plain first, rotated in `RouteLoading`; Seedha and reduced motion hold the first line): Page khul raha hai… · Tera desk set kar rahe hain… · Copy palat ke dekhte hain…
- Route loading status aria (`copy.empty.loading.routeAria`): Naya page khul raha hai

### Page titles, route announcements & focus
- Route names (`copy.a11y.routeNames`): `Naya chat` (draft `/chat`), `Chat` (`/c/:id` threads), `Saari chats`, `Mera Stash`, `Characters`, `Character`, `Folders`, `Progress`, `Mini games`, `Cheat sheets`, `Visualisations`, `Flashcards`, `Settings`, `Exam centre`, `Pehle intro`, `Studio`, `Login`, `Page mila nahi`.
- Tab title format: `{screen} · NiNiExamBuddy`; pending chat titles use `Naya chat`; landing keeps its `index.html` title unchanged. 404 header and title: `Page mila nahi`. Shell route changes announce the page name once in a polite `role="status"` region; chat replies keep their own live region.
- Skip link: `Seedha content pe jao` (first Tab in the shell, targets `#main-content`, clear focus ring).
- Header chrome reuses existing labels, no new strings: sidebar trigger `copy.sidebar.toggle`, phone sidebar sheet close `copy.common.close`, sidebar open/collapse tips `copy.sidebar.expand` / `copy.sidebar.collapse`, Shortcuts `copy.shortcuts.triggerAria`, Quiz `copy.quiz.launcherTitle`, chat `⋯` `copy.sidebar.thread.actionsLabel`, Dimaag meter `copy.chat.context.aria`, back `copy.common.back`. Long page and chat titles keep the visible title as the tooltip text.

### Quiz
- Launcher title: Quiz le mera · Difficulty: Aasan · Theek-thaak · Dimaag hila de
- Launcher exam form: eyebrow `Exam form` · subject field `Subject / Concept (optional)` (same topic input, hint and validation; start stays `Shuru kar`, cancel `Rehne de`) · difficulty cards with one-line Hinglish hints: `Aasan` `Basics ke seedhe sawaal.` · `Theek-thaak` `Exam jaisa mixed level.` · `Dimaag hila de` `Tough sawaal, poora dimaag.`
- Kitchen sink labels (`copy.kitchen`): `quizLauncherLabel` `Exam form preview, paper header + difficulty cards` · `quizLauncherLiveHint` `Live launcher: trigger tap karke asli exam form kholo. Focus subject field pe jaata hai aur band pe trigger pe wapas aata hai.` · `quizLauncherLongLabel` `Long concept name, 320 px frame` · `quizLauncherLongConcept`.
- Correct (rotate): Sahi jawab! Topper vibes. · Ekdum sahi. Sharma ji nervous hain. · Bilkul! Ab ise bhoolna mat.
- Wrong first try (rotate, then `whyWrong` + nudge): Uff, trap mein phas gaya. Ek aur try? · Galat, par confidently galat. Respect. Hint padh. · Close tha. Bahut close. Phir se.
- Wrong twice: Koi na. Explanation padh, agli baar pakka.
- Hint button: Hint de do · Hint taken: Hint liya, half points. Imaandari ka zamana hai.
- Cheater Buddy: nudge → one wrong option eliminated → direct reveal; replies stream with `Buddy type kar raha hai…`. The launcher opens the panel (`Cheater Buddy kholo`, `Cheater Buddy band kar`, `Band kar`) and closing hides the history. Idle: Seedha jawab nahi milega. Thoda force kar, ya options pe dimaag laga.
- Teacher patrol (only while Cheater Buddy is open): warning banner and card `Chup… teacher aa rahe hain!` / `Turant buddy chhupa le, warna pakde jaoge.` / `Chhupa le` / `Esc bhi chalega`; watching `Teacher nazar daal rahe hain…`; caught `PAKDE GAYE!` · `Pakde gaye!` · `Teacher ne Cheater Buddy dekh liya. Thodi der ke liye zabt.` · `Yeh kya chhupa ke rakha hai?`; confiscated `Buddy zabt` · `Teacher ke paas hai. Wapas aayega {seconds}s mein.`; safe `Bach gaya ×{count}` · `Teacher chale gaye. Buddy wapas hai.`
- Report card ranks: Backbencher Certified · Average Enjoyer · Topper Material · Sharma Ji Ka Beta Level
- Rank lines: Koi na, ab galtiyon se dosti karte hain. · Theek hai, par aur ho sakta hai. · Bas thoda aur aur tu legend. · Ghar pe frame karwa le ye score.
- Close mid-quiz confirm: Quiz beech mein chhod raha hai? Progress chala jayega. · Buttons: Haan, chhod · Nahi, khelna hai

### Studio tools and flashcards
- Composer tools row: `Flashcards banao` / `Is chat ke concept se flip cards`.
- Create dialog: title `Flashcards banao`, description `Colorful flip cards: ek taraf sawaal, doosri taraf jawaab.`, placeholder `Jaise: Thermodynamics ke 8 flashcards banao: laws, formulas aur common traps…`, note `Flip cards banenge aur Flashcards library mein save honge.`, submit `Flashcards banao`, saved `Flashcards ban gaye aur save ho gaye`, open library `Flashcards khol`.
- Create dialog stages (games, cheat sheets, visuals): hint `Thoda time lag sakta hai (1-2 minute). Dialog khula rakh.`; `Idea soch rahi hoon…` → `Bana rahi hoon, thoda wait…` with `{count} characters likhe ja chuke hain` → cheat sheets/visuals `Verify kar rahi hoon, sab kuch sahi hai ya nahi…` → when issues are flagged `Jo galat tha, woh theek kar rahi hoon…` → `Check kar rahi hoon…`. Cancel `Cancel kar`, cancelled `Cancel ho gaya.`, failed `Ban nahi paya. Phir try kar.`, saved-local `Sab tere device pe save hota hai.`.
- Library (`/flashcards`): eyebrow `Flip karke yaad karo`, title `Flashcards`, description `Thick, colorful cards: sawaal ek taraf, jawaab doosri taraf. Flip karo, khud ko test karo.`, action `Naye flashcards`, empty title `Abhi koi flashcard deck nahi`, empty description `Chat ke tools se ya yahan se pehla deck banao. Sawaal ek taraf, jawaab doosri taraf.`, empty CTA `Pehla deck banao`, open `Khol`, count badge `{n} cards`, first question `Pehla sawaal: {question}`, labels `Sawaal` / `Jawaab`.
- Viewer: kickers `Sawaal` / `Jawaab`, flip hints `Tap karke jawaab dekh` / `Wapas sawaal dekhne ke liye tap kar`, flip buttons `Jawaab dekh` / `Sawaal dekh`, steps `Pichla` / `Agla`, shuffle `Ulta karo`, reset `Phir se`, marks `Yaad hai` / `Dobara`, statuses `Yaad` / `Dobara` / `Baaki`, hint label `Hint`, counter `{current} / {total}`, card aria `Card {current} / {total}: {question}. Tap karke jawaab dekh.`, live `Card {current} / {total}: {question}`.
- Completion card: title `Deck khatam!`, summary `{known} yaad, {again} dobara`, all-known `Sab {known} yaad! Ekdum solid revision.`, re-queue `Dobara karo ({n})`, restart `Poora deck phir se`, close `Band kar`, progress aria `Deck ka progress`, dot status `Card {current} / {total}: {status}`, study hint `Tap = flip, arrows = aage piche, S = shuffle, R = reset`.

### Progress
- Points chip tooltip: Streak aur Dimaag Points, tera padhai ka hisaab
- Daily missions: Aaj ke 3 kaam · Ek doubt poochh · Samajh aa gaya stamp · Ek quiz sawaal sahi kar · Teeno done pe +15 bonus · Teeno done! +15 Dimaag Points bonus mil gaya.
- Mission complete toast: Aaj ke teeno mission done! +{points} Dimaag Points bonus.
- Streak +1: {streak} din ki streak! Chain mat todna.
- Streak broken (once, kind): Streak toot gayi, koi na. Aaj se naya chapter.
- Daily goal met: Aaj ka target done. Ab Netflix guilt-free. 🍿
- Daily goal toast: Aaj ka target poora! {points}/{goal} Dimaag Points.
- Rank up banner: Promotion! Ab tu {rank} hai.

### Onboarding ("Pehle intro")
An admission interview with NiNi: every question lives in a sticky-note bubble with a Kalam aside, and the answers fill a live Admit card. Reaction pools in `copy.onboarding.reactions` keep the plain, joke-free line first (used in Seedha mode and at roast level 0). Every step aside and validation nudge is a `{ masti, seedha }` pair, so toggling Seedha mid-step swaps asides, reactions and nudges immediately.

- Seedha toggle chip (`copy.onboarding.experience.seedha` "Seedha", aria `Seedha mode`): sits in the intro top bar with `aria-pressed`, reads/writes the existing `settings.copyTone` (`masti` / `seedha`) and adds no new setting key. Toggling shows one toast from plain-first pools (`copy.onboarding.experience.seedhaOn` / `seedhaOff`): on `Seedha mode on. Ab bina taane, saaf baat.` · `Seedha mode on. Exam week ke liye shaant copy.`; off `Masti mode on. Copy phir se chatpati.` · `Masti mode on. Thoda mazaak wapas.`

| Step | Question | Masti aside | Seedha aside |
| --- | --- | --- | --- |
| name | Pehle naam bata, admission form khaali nahi jaata. | Nickname bhi chalega. Roll number mat dena. | Naam ya nickname likh de, aage isi se bulaungi. |
| stage | Aajkal kis race mein daud raha hai? | Koi race nahi? General bhi valid jawab hai. | Apna level chun le. General bhi ek valid option hai. |
| scary | Kaunse subject se raat ko neend nahi aati? | Sach bata, yahan koi teacher nahi dekh raha. | Jo subject mushkil lagta hai, woh chun le. |
| strong | Aur kisme tu already Sharma ji ka beta hai? | Thoda flex allowed hai. | Jis subject mein tu comfortable hai, woh chun le. |
| interests | Tera time kahan jaata hai? Wahi se analogies banaungi. | Cricket, memes, rasoi, sab chalega. | Apne interests chun le, inhi se analogies banaungi. |
| style | Dimaag mein baat kaise ghusti hai? | Galat jawab nahi hai, bas tera tarika. | Koi bhi tarika theek hai, jo samajhne mein aasan lage. |
| vibe | Bhasha kitni desi, aur roast kitna tez? | Slider ghuma, main sample sunati hoon. | Hinglish ka mix aur roast level set kar de. |
| goal | Koi goal ya deadline sar pe hai? | Nahi hai toh bhi chalega, chill bhi ek goal hai. | Goal ya deadline ho toh likh de. Optional hai. |
| buddy | Ab apna study buddy chun. Main bhi option mein hoon, hint hint. | Baad mein Settings se badal sakta hai. | Apna study buddy chun le. Baad mein Settings se badal sakta hai. |

- Hints (one small line under the control): name "Bas ek naam ya nickname, 30 akshar tak." · address "Bhai = \"samjha?\", behen = \"samjhi?\", baaki neutral." · subjects "Ek se zyada chun sakta hai. Apna subject neeche jod de." · general mode "General mode hai, kuch chunna ho toh chun le, warna seedha Aage dab de." · strong "Jo darr wali list mein hai wo yahan nahi aayega." · interests "Ek se zyada chun sakta hai."
- Privacy line: Sab kuch sirf tere device pe save hota hai, tere account ke andar. Koi drama nahi.
- Address chips: Bhai (Phir bolungi: "Samjha?") · Behen (Phir bolungi: "Samjhi?") · Dost (Gender-neutral: "Samajh aaya?") · Bas naam se (Naam se bulaungi, neutral verbs.).
- Stage options: Class 6-8 · Class 9-10 · Class 11-12 Science / Commerce / Arts · JEE prep · NEET prep · College / University · Govt exams · Koi aur exam (CAT, GATE…) · Working professional · General, koi focus nahi.
- Style cards: Desi analogies (Current ek azaad chhokra, resistance hostel warden.) · Step-by-step (Step 1: formula. Step 2: values daal. Bas.) · Kahani suna ke (Ek baar ek electron exam ke din ghar se nikla…) · Exam hacks (Pehle exam angle, phir shortcut, marks pakke.).
- Vibe: Hinglish ka mix? Hindi zyada · Balanced mix · English zyada (live sample per option). Roast kitna sahega? Slider thumb emoji 0 to 5: 😇 🙂 😏 😈 🌶️ 🔥 with labels Bilkul seedha 😇 · Halki si chutki · Thoda teasing · Normal roast · Tez roast 🌶️ · Full roast, dil se pyaar 🔥 and the live roast samples.
- Goal fields: Goal ya focus (Exam ho ya kaam ka goal, jo bhi ho. Dono optional hain.) · Deadline ya exam ka mahina (Approx chalega. Na ho toh khaali chhod de.). Goal placeholder `Jaise: CAT 2026, DSA interview`. Buddy greeting label: Pehli baat:.
- Buttons: Aage · Skip kar (goal step while both fields are empty) · Admit kar do · Wapas · Baad mein. Skip confirm: "Intro chhod de?" / "Bina intro ke main generic teacher ban jaungi. Baad mein Settings se kabhi bhi kar sakta hai." / Haan, baad mein · Nahi, karte hain.
- Errors (under the control): name "Naam toh likh de, warna tujhe bulaungi kaise?" · "30 akshar se lamba naam? Koi cool nickname hi rakh le." · address "Ek chun le: bhai, behen, dost ya bas naam se." · stage "Apna level toh chun le." · interests "Ek interest toh chun le, warna analogies kahan se laaun?" · style "Ek style chun le." · buddy "Ek study buddy toh chun le." · list max "Ek list mein zyada se zyada {max} cheezein aa sakti hain." · custom too long "Itna lamba? Chhota likh de ({max} akshar tak)." · save failed "Save nahi ho paya. Storage check kar ke phir se try kar."
- Nudges (NiNi's aside on a validation error; each a `{ masti, seedha }` pair): name "Naam ke bina admit card pe kya likhun, 'Mr. Mystery'?" / "Naam toh likh de." · name too long "Itna lamba naam? Chhota nickname hi de de." / "Chhota nickname likh de." · address "Ek chun le, warna main confuse hoke 'aap' bolne lagungi." / "Ek chun le: bhai, behen, dost ya bas naam se." · stage "Ek race toh chun, General bhi chalega." / "Ek level chun le." · interests "Ek interest toh de, warna analogies ghar se laaun?" / "Ek interest chun le." · style "Ek tarika chun le, sab valid hain." / "Ek style chun le." · buddy "Ek buddy toh chun le, akela padhna boring hai." / "Ek study buddy chun le." · list max "Bas {max} tak, warna poori copy bhar jayegi." / "Ek list mein {max} se zyada nahi." · custom too long "Itna lamba? Chhota likh de ({max} akshar tak)." / "Chhota likh de ({max} akshar tak)." · save failed "Form atak gaya. Ek baar phir try kar." / "Save nahi ho paya. Storage check kar ke phir se try kar."
- Admit card: title "NiNi Coaching Centre: Admit card", rows Naam · Bulaun · Scene · Darr · Boss · Duniya · Style · Vibe · Goal, photo label "Photo", empty slot "____", vibe "{mix} · Roast {level}/5", phone ribbon "Form abhi khaali hai" / "Card dekh" (aria "Admit card dekh"; tag values wrap to two lines with the full value in `title`), drawer title "Tera admit card", row aria "{label} badalne ke liye wapas jao".
- Resume hint (`copy.onboarding.experience.resumeHint`): "Wahin se jahan chhoda tha." Small sticky note above NiNi for 4 s when an unfinished intro resumes.
- Finale: "Form jama ho raha hai..." · "ADMITTED" · "Admission pakka, {name}! Ab bhaagne ka option nahi hai." · "Chal padhte hain" · share icon button title "Share kar" (aria "Admit card share kar") opens the admit card ShareCardDialog; unsupported share falls back to copying "Admit card: {name} · NiNi Coaching Centre".
- Reaction examples (pools in `copy.onboarding.reactions`; each key has a plain, joke-free line first, then 1 to 3 roast lines; Seedha mode and roast level 0 pick `pool[0]` immediately, even when toggled mid-step): stage jee "JEE? Physics, Chemistry aur Maths, teeno ko step by step cover karenge." / "JEE? Physics, Chemistry, Maths ka triple action. Chai ready rakhna." · stage working "Office ke baad padhai? Chhote topics mein baant ke aage badhenge." / "Working professional? Lunch break mein bhi revision ho sakta hai." · stage curious "Bina exam ke padhna? Jahan se mann kare wahan se shuru karte hain." / "Koi focus nahi? Chill, jahan mann kare wahan se shuru karte hain." · scary Physics "Physics? Concepts clear karenge, phir numericals aasan lagenge." / "Physics? Concept samajh liya toh numericals gulaam ban jayenge." · scary empty "Kisi se darr nahi? Toh chalo, sab subjects ko test karte hain." / "Zero darr? Toh chalo, sab subjects ko test karte hain." · strong Maths "Maths? Formula yaad karne se pehle samajhna zaroori hai, wahi karte hain." / "Maths? Numbers se darna chhod, main step-by-step kholungi." · interest Cricket "Cricket! Ab har formula ko over aur run mein todungi." / "Cricket? Cover drive aur concept, dono ki practice karwati hoon." · style exam-hacks "Exam hacks, pehle exam angle phir shortcut." / "Exam hacks? Pehle exam angle, phir shortcut, marks pakke." · roast 0 "Bilkul shanti. Main itni sweet bhi ho sakti hoon." / "Bilkul seedha, bina kisi taane ke samjhaungi." · roast 5 "Full roast mode, concept pe poora taana, tujh pe nahi." / "Full roast, dil se pyaar: exam ki hawa tight, tera dimaag light." · buddy sharma-ji-ka-beta "Sharma ji ka beta? Thoda topper pressure rahega, par kaam aayega." / "Sharma ji ka beta? Toh ab thoda topper pressure bhi jhelna padega."

### Share card
- Dialog: title `Share card` · description `Preview dekh, phir download ya share kar.` · close `Band kar` · preview alt `Tera share card ka preview`
- Card titles: `Admit card` · `Report card` · `Progress poster`
- States: rendering `Card ban raha hai…` · render failed `Card nahi ban paya. Phir se try kar.` · retry `Phir se try kar`
- Actions: download `Download kar` · share `Share kar` · sharing `Share khul raha hai…`
- Toasts: downloaded `Save ho gaya: {file}` · download failed `Save nahi ho paya. Phir se try kar.` · unsupported share `Share yahan support nahi hai. Download kar le ya text copy kar le.` · text copied `Text copy ho gaya.`
- Admit canvas: header `NiNi Coaching Centre` · kicker `Admit card` · photo `Photo` · labels `Naam` · `Bulaun` · `Scene` · `Duniya` · `Teacher` · `Vibe` · `Goal` · vibe `Hinglish mix · Roast {level}/5` · stamp `ADMITTED` · footer `NiNiExamBuddy` · empty `____`

### Settings helper lines (`ItemDescription`)
- Theme: Copy ka rang badal. Marks nahi badlenge, sorry.
- Font size: Chashma ho toh bada kar le.
- Motion: Animations band karni hain? Theek hai, boring insaan. (Seedha: Animations kam ya band karo.)
- Show thinking: NiNi kya soch rahi hai, live dekh.
- Idle nudges: Chup ho jaane pe NiNi tujhe poke karega.
- Gamification: Points, streaks, ranks. Band kar sakta hai, judge nahi karunga.
- Copy tone: Masti ya seedha — jokes chahiye ya nahi.
- Memory switch: NiNi ko yaad rakhne de.
- Delete everything: Sab kuch hamesha ke liye uda dega. Wapas nahi aayega.
- Delete confirm input hint: Pakka hai toh "haan pakka" likh.

### Global status strips (shell)
- Offline strip (`copy.status.offline.pool`, plain first, picked by `pickLine` with key `offline`; Seedha holds the first line): `Net nahi hai. Purane chats khulenge, naye jawab ke liye net chahiye.` · `Net chala gaya, copy yahin hai. Purane chats khulenge, naya jawab net aane pe.` · `WiFi ne chhutti le li. Purane chats aur notes abhi bhi khulenge.` · `Net nahi hai, par padhai rukti nahi. Purani chats padh le, naya jawab baad mein.`
- Storage strip reuses `copy.data.storageWarn`, `copy.data.storageNearlyFull` and `copy.data.storageUnavailable`; the backup button is `Backup le le` (`copy.status.storage.exportButton`) and `Backup ban raha hai…` (`copy.status.storage.exporting`). Export toasts stay `copy.data.exportDone` / `copy.data.exportFailed`.
- Toast copy is unchanged (audit only): success, error and neutral toasts keep their existing strings and wrap inside the capped width.

### Notification ask (`copy.notifications`, one-time desk note in chat)
- Title `Notifications on karun?` (`promptTitle`). Helper is a plain-first pool (`promptBody`, Seedha holds line 0): `Jawab ya quiz background mein ready ho toh turant bata denge.` · `Background mein ho ya doosre tab mein, jawab ya quiz ready hote hi khabar mil jayegi.` · `Padhai background mein chalti rahegi, ready jawab ya quiz ki khabar turant aa jayegi.`
- Buttons: primary `Haan, on karo` (`promptAllow`, also reused by Settings: Browser notifications), secondary `Baad mein` (`promptLater`) and a 44 px close labelled `Notification wala note band kar` (`promptDismissAria`). On short phone heights the compact row shows `Kyun?` (`promptWhy`; aria `promptWhyAria` `Kyun? Notification ka kaaran khol ya band kar`) to reveal or collapse the helper while the buttons stay visible.
- Polite announcement (`promptStatus`): `Notification ka sawaal: jawab ya quiz background mein ready ho toh turant bata denge.` Shown once in a hidden polite status region when the note appears. No auto-focus, no looping motion, no auto-open of the browser prompt (it only opens from the primary click).
- Existing toasts, unchanged: `promptGranted` `Notifications on ho gaye!` · `promptDenied` `Browser ne notifications block kar diye. Site settings se allow kar sakta hai.` · `promptUnsupported` `Ye browser notifications support nahi karta.`
- Kitchen sink labels (`copy.kitchen`): `notificationAskTitle` `Notification ask, polite desk note` · `notificationAskDescription` `Eligible first chat mein header ke neeche in-flow desk note: bell tile, Kalam title, plain-first helper, Haan on karo / Baad mein aur 44 px close. 320-390 px pe buttons apni row mein; short phone heights pe compact row Kyun? se helper kholti hai, buttons visible rehte hain. Koi auto-focus ya loop nahi; Seedha first line hold karta hai.` · `notificationAskSampleLabel` `Eligible state, live copy` · `notificationAskNarrowLabel` `Phone width, buttons apni row mein` · `notificationAskCompactLabel` `Compact row, short phone heights (Kyun? se helper kholo)` · `notificationAskAllowToast` `Sample allow: asli prompt sirf click pe khulta hai.` · `notificationAskLaterToast` `Sample Baad mein: ask band, scoped flag set.` · `notificationAskDismissToast` `Sample close: ask band, scoped flag set.`

### Errors (what happened + what to do)
- Rate limit: Itne sawaal? Thoda saans le, 1 minute mein phir try kar.
- Upstream: Dimaag thoda hang hai. Phir se bhej, ho jayega.
- Timeout: Jawab bahut lamba soch liya. Chhota sawaal bhej ya phir try kar.
- Offline: Internet gaya. Purane chats padh sakta hai, naye ke liye net chahiye.
- Too big: File bahut moti hai (max {mb} MB). Chhoti wali bhej.
- Unsupported file: Ye file meri samajh ke bahar hai. PDF, DOCX, TXT ya photo bhej.
- Storage: Browser storage full/blocked hai — chats save nahi ho rahe. Export kar le.
- Image unreadable: Photo dhundhli hai yaar. Thoda roshni mein, seedha khinch.

### Error and interrupted notes (`ErrorTurn`, `NoticeBadge`)
- Calm paper note from NiNi with a kind-tied mood and small icon tile, destructive only on the tile, never a red-flooded card. Short titles (`copy.errors.titles`, generic `copy.errors.title`): `Net nahi hai` · `Thoda saans le` · `Jawab thoda late ho gaya` · `Ek chhota hiccup` · `Login phir se` · `Data bahut bada` · `Request mein kuch theek nahi` · `Andar hi andar gadbad` · `Kuch atak gaya`.
- Offline hint (`copy.errors.offlineHint`): `Purane chats abhi bhi khulenge. Net aane pe phir se try kar sakta hai.` Retry stays in tab order but is disabled (`aria-disabled`) while offline, so it never fails silently.
- Interrupted / stopped turn: marker `Ruk gaya tha` (`copy.chat.interruptedTitle`), plain explanation `Jawab beech mein ruk gaya. Phir se try kar sakta hai.` (`copy.chat.interrupted`), partial-text hint `Jitna jawab aaya hai woh upar dikh raha hai.` (`copy.chat.interruptedHint`). Partial text stays visible above the note; Retry (`Phir se try kar`, `copy.errors.retry`) uses the existing regenerate; nothing auto-resumes.
- Primary Retry is `Phir se try kar` (`copy.errors.retry`) on every error kind; existing secondary actions (inline footer Copy / Retry) stay where they are.
- `NoticeBadge` reuses `copy.notices` (`tier-fallback`, `context-trimmed`) as a calm paper strip; no new notice strings.
- Kitchen sink labels (`copy.kitchen`): `errorTurnTitle` `Error & interrupted notes, every kind` · `errorTurnDescription` · `errorOfflineLabel` · `errorRateLimitLabel` · `errorTimeoutLabel` · `errorUpstreamLabel` · `errorAuthLabel` · `errorTooLargeLabel` · `errorBadRequestLabel` · `errorInternalLabel` · `errorGenericLabel` · `errorInterruptedLabel` · `errorInterruptedErrorLabel` · `errorInterruptedPartial` · `errorNoticeLabel` · `errorLongLabel` · `errorLongMessage` · `retryClicks`.

### Easter eggs (small, rare, delightful)
- Sending an empty message (button disabled → tooltip): Khaali message? Deep. Par main mind-reader nahi hoon.
- Tapping the logo 5 times: mascot does a spin; toast "Haan haan, main cute hoon. Ab padh."
- Typing "padhai nahi hogi" exactly: placeholder answers "Hogi. Ek chhota sawaal se shuru kar."
- First chat after 1 am: toast once "Raat ke 1 baje padhai? Sharma ji ka beta bhi so gaya."
- Konami code in kitchen sink only: confetti. (Dev joke, never in prod copy.)
