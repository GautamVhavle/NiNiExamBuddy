# AI Elements & shadcn/ui contract

**AI Elements are mandatory** for every chat surface. They are copy-in patterns built from shadcn/ui components (no package). The full upstream docs are vendored in [`docs/vendor/shadcn/`](vendor/shadcn/README.md) — read the page for the pattern you're building before writing code. This file says *which* pattern and component builds each part of NiNiExamBuddy and how we skin it.

## 1. Ground rules

1. **Compose, don't fork.** Build every chat UI from the pattern's shadcn components (`Message`, `Bubble`, `MessageScroller`, `Trace`, `InputGroup`, `Attachment`, `CodeBlock`, `Marker`, `HoverCard`, `Questionnaire`…). Never hand-roll a scroller, bubble, collapsible step list, chip input or code block.
2. **Skin through variants and tokens.** The "Rough Copy" look is applied by (a) theme tokens, (b) `cva` variants we add to the generated `src/components/ui/*` files (e.g. `Bubble variant="sticky"`, `Button variant="stamp"`), (c) `className` on composition parts. Keep each shadcn file's exports and props intact so upstream updates still merge.
3. **Base UI, not Radix.** `npx shadcn@latest init` with the **Base UI** base. Polymorphism is the `render` prop (`<TooltipTrigger render={<Button … />}>`), **not** `asChild`. Copy examples from the `base` docs only.
4. **AI SDK message parts drive rendering.** Branch on `part.type` (`text`, `reasoning`, `file`, `source-document`, `data-*`) exactly as the pattern pages show. Never parse UI out of message text, except the `[S1]` citation markers (§4.6).
5. **Brand objects wrap primitives.** `StickyNote` = `Bubble` skin; `RuledSheet` = `MessageContent` skin; `Stamp` = `Button variant="stamp"`; `Mascot` = `Avatar` inside `MessageAvatar`. They add look and motion only.
6. **Same shape everywhere.** Every "step NiNi took" (thinking, notes read, memories used) is a `TraceLine` inside one `Trace`, so the whole app speaks one visual language.

## 2. Install set (Task 1.2)

```bash
npx shadcn@latest add message-scroller message bubble input-group attachment trace code-block marker \
  hover-card progress dropdown-menu tooltip button button-group avatar badge item empty field label \
  input textarea card dialog sheet drawer popover command sidebar scroll-area separator skeleton spinner \
  switch slider radio-group tabs select toggle-group sonner kbd questionnaire collapsible
npm i shiki streamdown @streamdown/math @streamdown/mermaid katex @shadcn/helpers
```

CSS (`src/index.css`, in this order): `@import "tailwindcss";` → `@import "shadcn/tailwind.css";` (gives `shimmer`, `scroll-fade`) → `@import "./styles/typeset.css";` (download from `https://ui.shadcn.com/typeset.css`) → `@import "./styles/themes.css";` → Streamdown `@source` lines → KaTeX CSS. **Do not install `@streamdown/code`**: shadcn `CodeBlock` ships its own Shiki highlighter (`src/lib/highlighter.tsx`) and receives fenced code via Streamdown `components.code` (`vendor/shadcn/components/code-block.md` § Markdown). Add `latex`, `c`, `cpp`, `java` to the highlighter's language list.

## 3. Pattern map

| NiNi surface | AI Element / component | Vendored doc | Our file |
| --- | --- | --- | --- |
| Thread scroll, anchoring, jump-to-latest | **Chat** = `MessageScroller*` | `ai-elements/chat.md`, `components/message-scroller.api.md` | `features/chat/MessageList.tsx` |
| One turn, avatar, header, actions | **Message** = `Message`, `MessageAvatar`, `MessageHeader`, `MessageContent`, `MessageFooter`, `MessageGroup` | `ai-elements/message.md`, `components/message.md` | `UserTurn.tsx`, `AssistantTurn.tsx` |
| User text (sticky note) | `Bubble variant="sticky"` + `BubbleContent` | `components/bubble.md` | `components/brand/StickyNote.tsx` |
| Images/docs sent by user | `Attachment orientation="vertical"` / `size="sm"` in `MessageContent` | `components/message.md` § Attachment, `components/attachment.md` | `UserTurn.tsx` |
| Live thinking | **Reasoning** (`Trace` + `TraceCollapsible`) | `ai-elements/reasoning.md` | `ReasoningLine.tsx` |
| "How NiNi answered" summary | **Chain of Thought** (collapsed `Trace` of steps) | `ai-elements/chain-of-thought.md` | `WorkTrace.tsx` |
| Notes used for the answer | **Sources** (`Trace` list from `source-document` parts) | `ai-elements/sources.md` | `SourcesLine.tsx` |
| `[S1]` refs inside the answer | **Inline Citation** (`HoverCard` + `Button size="xs"`) | `ai-elements/inline-citation.md` | `Markdown.tsx` (`components.a`) |
| Markdown, math, code | Streamdown + **Code Block** + Typeset | `components/code-block.md` § Markdown, `utils/typeset.md` | `Markdown.tsx` |
| Composer + attachments | **Prompt Input** (`InputGroup`, `Attachment`, `DropdownMenu`) | `ai-elements/prompt-input.md` | `Composer.tsx` |
| Character + Model menus in composer | **Model Selector** (two `DropdownMenuRadioGroup` menus) | `ai-elements/model-selector.md` | `PersonaPicker.tsx`, `TierPicker.tsx` |
| "Dimaag meter" (context used) | **Context** (`Progress` + Dialog/Drawer context map with treemap) | `ai-elements/context.md` | `ContextMeter.tsx`, `ContextMapDialog.tsx`, `ContextTreemap.tsx` |
| System events in the thread (compaction, character switch, quiz done) + rewind | **Checkpoint** (`Marker variant="separator"` + Restore button) | `ai-elements/checkpoint.md`, `components/marker.md` | `ThreadMarker.tsx` |
| Onboarding & quiz questions | `Questionnaire` (controlled, animated items, card composition) | `components/questionnaire.md`, `questionnaire.api.md` | `OnboardingFlow.tsx`, `QuizQuestionCard.tsx` |
| Empty states | `Empty` (`EmptyHeader/EmptyMedia/EmptyTitle/EmptyDescription`) | `components/empty.md` | `components/layout/EmptyState.tsx` |
| Settings rows, memory list, docs, character list | `Item` (`ItemMedia/ItemContent/ItemTitle/ItemDescription/ItemActions`) | `components/item.md` | `SettingRow.tsx` etc. |
| Loading text ("soch raha hai…", pending titles) | `shimmer` utility (+ `Marker` + `Spinner`) | `utils/shimmer.md` | — |
| Overflow edges (chips, code, sidebar) | `scroll-fade-*` utility | `utils/scroll-fade.md` | — |
| Model-free demo conversations | `@shadcn/helpers/ai-sdk` `createChat()` | `helpers/ai-sdk.md` | `features/dev/KitchenSink.tsx` |

**Deliberately unused in v1** (no agent tools yet): Tool, Confirmation, Plan, Queue, Task, Subagent, Terminal, Stack Trace, Test Results, File Tree. Revisit Plan/Queue if we add "Study plan banao".

## 4. Recipes

### 4.1 MessageList (Chat)
```tsx
<MessageScrollerProvider defaultScrollPosition="start" scrollMargin={headerHeight}>
  <MessageScroller className="data-pending-scroll:opacity-0">
    <MessageScrollerViewport aria-label={copy.chat.transcriptLabel} className="scroll-fade-none">
      <MessageScrollerContent aria-busy={busy} className="mx-auto w-full max-w-(--chat-width) gap-6 px-4 sm:px-6">
        {messages.map((m) => m.role === 'user'
          ? <MotionMessageScrollerItem key={m.id} messageId={m.id} variants={presets.slap} …><UserTurn message={m} /></MotionMessageScrollerItem>
          : <MotionMessageScrollerItem key={m.id} messageId={m.id} variants={presets.listItem} initial={isNewTurn ? 'hidden' : false} animate="visible"><AssistantTurn message={m} streaming={busy && m === messages.at(-1)} /></MotionMessageScrollerItem>)}
      </MessageScrollerContent>
    </MessageScrollerViewport>
    <div aria-hidden="true" data-slot="chat-scroll-fade" data-edge="top" className="pointer-events-none absolute inset-x-0 top-0 h-6 bg-linear-to-b from-background to-background/0" />
    <div aria-hidden="true" data-slot="chat-scroll-fade" data-edge="bottom" className="pointer-events-none absolute inset-x-0 bottom-0 h-6 bg-linear-to-t from-background to-background/0" />
    <MessageScrollerButton variant="tab" size="sm" behavior={reduced ? 'auto' : 'smooth'} aria-label={copy.chat.jumpToLatestAria}>
      <ArrowDownIcon aria-hidden="true" /> {copy.chat.jumpToLatest}
    </MessageScrollerButton>
  </MessageScroller>
</MessageScrollerProvider>
```
- Rows whose only part is `data-marker` render `<ThreadMarker>` (§4.9) inside a plain `MessageScrollerItem` instead of `AssistantTurn`; markers are inserted with `setMessages` so `useChat` and Dexie stay the single source of truth.
- `MotionMessageScrollerItem = motion.create(MessageScrollerItem)`; user notes keep `presets.slap`; assistant rows use `presets.listItem` (opacity + 6px rise) with `initial={isNewTurn && !reduced ? 'hidden' : false}` where `isNewTurn` means the row's message ids were not present at mount (`initialIds`). History on thread load uses `initial={false}`, streaming updates never re-mount the row (key = first message id) and scrolling never replays it.
- Edge fades: the primitives mirror `data-scrollable` (`start` / `end`) on the frame; the two overlay gradients toggle opacity through CSS only (`src/index.css`), so each fade shows only when the transcript can scroll in that direction, with no extra scroll listeners or layout reads. The viewport passes `scroll-fade-none` to opt out of the stock bottom mask.
- Scroll flow (`MessageList` controller, no `autoScroll`): a saved thread opens on the latest reply's first line when that reply is taller than the viewport (short replies clamp to the transcript end so the whole reply is visible), and keeps re-aligning through lazy `AssistantTurn`/`UserTurn` fallbacks. A newly streamed reply is pinned to its first line once it outgrows the viewport while shorter replies stay bottom-clamped; wheel, touch, pointer, keyboard or scrollbar scrolling releases the pin so the reader keeps their place. Tapping jump-to-latest returns to the live edge and follows the rest of the stream until the reader scrolls again.
- Hide the viewport while `data-pending-scroll` is present (no jump on reload). `useMessageScroller().scrollToMessage` powers "jump to sources" and search hits.
- Jump-to-latest keeps the primitive's `data-slot="message-scroller-button"` and `data-active`; it is skinned with the paper `tab` variant (44 px, `ArrowDownIcon` + `copy.chat.jumpToLatest`, `aria-label` `copy.chat.jumpToLatestAria`) and becomes inert out of the tab order while at the live edge. `useMessageScrollerScrollable` returns only `{ start, end }`, so there is no unread count to display and no counter or dot is invented.

### 4.2 UserTurn
`Message align="end"` → `MessageContent` → optional `Attachment orientation="vertical"` (image, `AttachmentMedia variant="image"`, tap opens full-screen `Dialog`) and doc `Attachment size="sm"` chips → `StickyNote` (`Bubble align="end" variant="sticky"` + `BubbleContent`) → `MessageFooter` with Edit (ghost `icon-sm` + Tooltip, visible on touch).

### 4.3 AssistantTurn
```
Message
├─ MessageAvatar → Mascot (character avatar; stays idle while streaming so the circular bubble never crops the thinking mood)
└─ MessageContent (RuledSheet skin: ruled background, red margin line)
   ├─ MessageHeader → character name (font-display, sm) · ThreadMarker-like timestamp
   ├─ WorkTrace (Chain of Thought, §4.4)
   ├─ Markdown (§4.6)
   ├─ notice Badges (tier-fallback, context-trimmed)
   ├─ MemoryChip
   ├─ MemeCard (data-meme part: taped print, tap opens the Dialog)
   └─ MessageFooter → FeedbackStamps · Copy · Retry · ⋯ (Rewind here)
```
Consecutive assistant turns from the same character sit in a `MessageGroup` with empty `MessageAvatar`s on earlier ones. While waiting for the first chunk, the pending thinking row renders the same `RuledSheet` with an empty margin spacer (no character avatar) and the rotating thinking label.

**MemeCard** (`src/features/chat/MemeCard.tsx`, `data-slot="chat-meme"`, `data-template`, `data-tilt`): an optional side-call meme from a persisted `data-meme` part (`{ template, lines, url }`, docs/ai-engineering §10.4) rendered below the reply text and `MemoryChip`, above the footer. It is a taped paper print (`bg-paper`, 2 px `border-foreground/80`, `rounded-[6px]`, `shadow-ink`, a washi-tape strip `data-slot="meme-tape"`, static `±1°` tilt from `data-tilt`, `max-w-[19rem]` on phones / `sm:max-w-[21rem]`). The image sits in a button that reserves the template's aspect ratio (`getMemeTemplate` width/height, fallback `4 / 3`), shows a `Skeleton` until `onLoad` and fades once (`opacity`, 200 ms, reduced: instant); `loading="lazy"` keeps offscreen memes off the wire. `alt` is `Meme: {lines}` and the button's `aria-label` is `Meme bada karo: {lines}` (all caption lines joined with ` / `). The `figcaption` carries the `memegen.link` credit and a `Bada karo` hint with `Maximize2Icon`. Tapping the print opens the existing `Dialog` (title `Exam meme`, `object-contain` image, 44 px `Meme band kar`). If the image fails to load, the print swaps for a sticky caption note (`Meme load nahi hua, captions yahan:`) and drops the expand hint; a missing/unsafe URL (`isSafeMemeImageUrl`) or empty lines renders nothing. Only the newest reply that landed this session pops its fresh meme in with `presets.pop` (`memeAnimateIn`, reduced: fade only); historical memes mount static and never replay on reload or scroll. Meme images load from `https://api.memegen.link` (allowlisted in `vercel.json` `img-src`); copying the reply copies only its text.

### 4.4 WorkTrace (Chain of Thought + Reasoning + Sources)
One `Trace` per assistant turn. While streaming it shows live lines; when done it collapses into a single summary line (Chain of Thought pattern) whose title counts the steps: *"3 kadam mein socha"*.
- **ReasoningLine** — copy of the Reasoning pattern's `ReasoningLine` (starts as a plain `TraceLine status="running"`, becomes `TraceCollapsible` once text arrives, opens while running, closes when done, user choice wins). Title: `{thinkingLabel}` → `Soch liya` + `TraceDescription` `{seconds}s` from `metadata.reasoningMs`.
- **SourcesLine** — Sources pattern over the message's `source-document` parts (deduped by `sourceId`): "Tere notes se {n} jagah padha" → list of `TraceLine`s (`FileTextIcon`, `notes.pdf · p.4`); clicking a line opens the doc preview `Sheet` at that chunk.
- **MemoryLine** — `TraceLine` "Teri {n} yaadein yaad ki" listing the memory texts sent with this turn (from `metadata.memoryIds`), each linking to Settings › Yaadein.
- Hidden entirely when `showReasoning=false` *and* there are no sources/memories.

### 4.5 Composer (Prompt Input + Model Selector)
```
<form> InputGroup
  ├─ InputGroupAddon align="block-start" → Attachment size="sm" chips (state: uploading|processing|error|done → shimmer for free)
  ├─ InputGroupTextarea (autosize ≤ 40vh, aria-label, placeholder rotates from copy deck)
  └─ InputGroupAddon align="block-end"
       ├─ attach: DropdownMenu trigger = InputGroupButton size="icon-sm" variant="outline" rounded-full (+)
       │    items: Photo khinch · Gallery se · Document · Stash se
       ├─ PersonaPicker  (Model Selector menu 1, `ml-auto`)  → avatar + name; menu rows show every character with a live 44 px animated, cursor-tracking avatar + Naya character link
       ├─ TierPicker     (Model Selector menu 2)             → standalone pixel emblem + label (Model chuno)
       └─ send/stop: InputGroupButton size="icon-sm" variant="default" rounded-full (ArrowUp ↔ Square)
```
Phones (< 640 px): the two menus collapse into one `DropdownMenu` chip "🦉 NiNi · <emblem>" with two `DropdownMenuRadioGroup`s. Drag-drop overlay and paste handled on the chat region. Enter/Shift+Enter per the Prompt Input keyboard section (Enter = newline on touch).

Chat header (`AppHeader`): sidebar trigger · title · `ShortcutsButton` (desktop only; opens the platform-tailored `ShortcutsDialog`) · Quiz launcher · Dimaag meter. `ShortcutsDialog` is mounted once by `AppSidebar` and toggles with `?` on desktop; phones and tablets open the same sheet from the profile menu. `usePlatform()` ([`src/lib/platform.ts`](../src/lib/platform.ts)) fingerprints mac / windows / linux / tablet / phone locally; the shared `ShortcutsList` (also in Settings › About) renders only that surface's shortcuts: ⌘ keys on Mac, Ctrl on Windows and Linux, tap and swipe gestures on touch devices, with the detected platform badge and a single-column-friendly usable layout.

### 4.6 Markdown
```tsx
<div className="typeset typeset-nini" data-accent={accent} data-slot="markdown">
  <Streamdown plugins={{ math, mermaid }} components={markdownComponents} parseIncompleteMarkdown tableMaxHeight={0}>
    {linkifyCitations(text)}
  </Streamdown>
</div>
```
- `markdownComponents` keeps `code`, `a`, `strong` above and adds token-styled overrides for `h1`-`h6`, `ul`, `ol`, `li` (wraps `defaultComponents.li`), `blockquote`, `hr`, `table` (owns the `max-w-full overflow-x-auto` wrapper), `thead`/`tbody`/`tr`/`th`/`td`, `img` (wraps `defaultComponents.img` so the streaming placeholder stays) and `details`/`summary`; the visual rules live in `src/styles/markdown.css` scoped to `[data-slot='markdown']` (docs/design-system.md §7). Parsing, plugins, streaming and `[S1]` handling are unchanged.
- `MarkdownCode` = the Code Block § Markdown recipe verbatim (`useIsCodeFenceIncomplete`, `useHighlightedCode`, `CodeBlockCopyButton disabled={incomplete}`). Language `mermaid` → render via the mermaid plugin path (if a custom `code` component bypasses the plugin, lazy-render a `MermaidDiagram` with the `mermaid` package once the fence is complete; show the CodeBlock while incomplete).
- `linkifyCitations` rewrites `[S1]` → `[S1](#cite-S1)`; `MarkdownLink` renders `#cite-*` hrefs as the **Inline Citation** `HoverCard` (title = doc name + locator, body = first 160 chars of the chunk) and all other links as external links with `rel="noreferrer"` + sr-only "(naye tab mein khulega)".
- `MarkdownStrong` → `<Highlight colorIndex={accent}>`.
- `typeset-nini` preset in `src/styles/typeset.css`: `--typeset-font-body: var(--font-sans); --typeset-font-heading: var(--font-sans); --typeset-size: var(--message-size); --typeset-leading: 1.65; --typeset-flow: 0.9em;`. Typeset is streaming-safe — don't add `:last-child`/`:has()` layout rules to message content. Mark non-prose children (`CodeBlock`, KaTeX display wrappers) `not-typeset` only if they visibly fight it.

### 4.7 Suggestion chips (removed)
The follow-up suggestion rail was removed from chat (`SuggestionChips.tsx` deleted); replies end clean. Character preview sample prompt chips and the landing demo suggestion buttons were removed too.

### 4.8 ContextMeter (Context pattern) — "Dimaag meter"
Header chip `ContextMeterChip` (`data-slot="context-meter-chip"`, 44 px paper pill) opens `ContextMapDialog` on click/keyboard: desktop Dialog, phone bottom Drawer (docs/design-system §5.9). The dialog is a bounded flex column with one `data-slot="context-map-scroll"` body (`min-h-0 flex-1 overflow-y-auto`), so it never clips on short screens or 320 px phones. `used` = last assistant `metadata.usage.inputTokens`, `limit` = tier managed input budget (`shared/context-map.ts`). Kept intentionally light: header, one summary (percent + `{used} / {limit} token`, band-tinted `Progress` with the 80% auto-compaction tick, optional `Cache {percent}%` pill when reported), `ContextTreemap` squarified layout (`shared/treemap.ts`) from the server-built `ContextSnapshot`, a compact wrap of 44 px legend chips, one selected-layer detail card (tokens, share, concise management note) and one inline auto-compaction status line (`ok` / `armed` / `compacted`, plus trimmed suffix). No separate cache/management/compaction cards. With no snapshot yet (new chat or legacy thread without snapshot), it renders only a friendly waiting note (`Context abhi khaali hai` / `Naksha agle jawab par`) instead of a fake allocation treemap. Never shows model names or raw provider context limits.

### 4.9 ThreadMarker (Checkpoint pattern)
`Marker variant="separator"` with `MarkerIcon` + `MarkerContent` (Kalam, small) between turns for: compaction ("📒 Purani baatein notes mein likh li — ab dimaag halka hai"), character switch, quiz finished (score), level change. Persisted as `data-marker` parts written client-side into a synthetic assistant-less row (store as a lightweight `StoredMessage` with role `assistant` and only a `data-marker` part — filtered out of requests by `buildChatRequest`). **Rewind**: assistant turn `⋯` → "Yahan tak wapas chal" = Checkpoint restore (`setMessages(messages.slice(0, i + 1))` + delete later rows in Dexie, with Undo toast).

### 4.10 Questionnaire (onboarding & quiz)
Use the styled `Questionnaire` in **controlled** mode with the **Animated Items** and **Card** compositions. Onboarding (`src/features/soul/onboarding/`): one item per step (`items` lists the current step and its choice values so `shortcuts="numbers"` works on single-choice steps), the question is the `QuestionnaireTitle` inside NiNi's sticky-note bubble, `QuestionnaireInput` for text and custom-add rows, `QuestionnaireError` under its control group (item `invalid`, chips stay neutral), explicit *Baad mein* skip in the top bar with a confirm, `Resume` defaults when re-run from Settings. Quiz: one item per question, `QuestionnaireChoice` per option (keys 1–4 via Shortcuts), custom validation hook → on wrong pick keep the item active, show `whyWrong` + nudge, allow one retry; `QuestionnaireProgress` replaced by our report-card-style progress via Custom Progress.

### 4.11 Lists & forms outside chat
Settings, memory, docs, characters: `Item` rows (`ItemMedia` icon/avatar, `ItemTitle`, `ItemDescription` = funny helper line, `ItemActions` = control). Forms: `Field` + `Label` + control + description. Shortcuts shown with `Kbd`. Empty lists: `Empty`. Loading: `Skeleton` in the item's shape.

## 5. Scripted demos (kitchen sink)

Every chat surface must render in `/dev/kitchen-sink` from `createChat<NiniUIMessage>()` scripts (see `helpers/ai-sdk.md`), using `writer.reasoning`, `writer.text`, `writer.data({ type: 'data-concept', … })` and `source-document` parts — including a long Hinglish ladder answer with math, a table, code, mermaid and `[S1]` citations, an interrupted turn and an error turn.
