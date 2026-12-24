// The interactive chat pane inside the landing dashboard demo. Reuses the
// app's real Message primitives, StickyNote, PersonaAvatar, persona role copy
// and voice player, while keeping all demo state local and scripted.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent } from 'react'
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  CopyIcon,
  FileTextIcon,
  Gamepad2Icon,
  ListChecksIcon,
  NotebookPenIcon,
  PlusIcon,
  PresentationIcon,
  SparklesIcon,
  SquareIcon,
  SquareStackIcon,
  WrenchIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { personaSampleSrc } from '@shared/voices'
import type { PersonaConfig } from '@shared/types'
import { copy } from '@/copy'
import { StickyNote } from '@/components/brand/StickyNote'
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from '@/components/ui/message'
import { personaRoleLine } from '@/features/chat/persona-role'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { VoiceSampleButton } from '../VoiceSampleButton'
import { DemoMicPill } from './DemoMicPill'
import { DemoProse, demoTextToPlain } from './DemoProse'
import { demoPersonaById } from './dashboard-data'
import type { DemoMessage } from './dashboard-data'
import type { DemoTab } from '../demo-context'
import { useSimulatedDictation } from './use-simulated-dictation'

export type DemoStreamingReply = {
  messageId: string
  fullText: string
  shown: string
  personaId: string
}

const STAMP_TONES = [
  'bg-hl-3 text-hl-ink',
  'bg-primary text-primary-foreground',
  'bg-hl-2 text-hl-ink',
] as const

const TOOL_MENU_ITEMS: readonly {
  tab: Exclude<DemoTab, 'chat'>
  icon: typeof ListChecksIcon
  label: string
  hint: string
}[] = [
  {
    tab: 'quiz',
    icon: ListChecksIcon,
    label: copy.composer.tools.quiz,
    hint: copy.composer.tools.quizHint,
  },
  {
    tab: 'game',
    icon: Gamepad2Icon,
    label: copy.composer.tools.game,
    hint: copy.composer.tools.gameHint,
  },
  {
    tab: 'cheatsheet',
    icon: NotebookPenIcon,
    label: copy.composer.tools.cheatSheet,
    hint: copy.composer.tools.cheatSheetHint,
  },
  {
    tab: 'visual',
    icon: PresentationIcon,
    label: copy.composer.tools.visual,
    hint: copy.composer.tools.visualHint,
  },
  {
    tab: 'flashcards',
    icon: SquareStackIcon,
    label: copy.composer.tools.flashcard,
    hint: copy.composer.tools.flashcardHint,
  },
]

export type DashboardChatProps = {
  threadKey: string
  messages: DemoMessage[]
  streaming: DemoStreamingReply | null
  persona: PersonaConfig
  suggestions: readonly string[]
  isDraft: boolean
  onSelectPersona: (id: string) => void
  onSend: (input: { text: string; hasAttachment: boolean }) => void
  onStopStreaming: () => void
  onOpenTool: (tab: DemoTab) => void
}

export function DashboardChat({
  threadKey,
  messages,
  streaming,
  persona,
  suggestions,
  isDraft,
  onSelectPersona,
  onSend,
  onStopStreaming,
  onOpenTool,
}: DashboardChatProps) {
  const d = copy.landing.dashboard
  const { reduced } = useMotionPrefs()
  const scrollRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const pinnedRef = useRef(true)
  const copyTimerRef = useRef<number | null>(null)

  const [text, setText] = useState('')
  const [attachment, setAttachment] = useState(false)
  const [attachOpen, setAttachOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [personaOpen, setPersonaOpen] = useState(false)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [stamped, setStamped] = useState<number | null>(null)
  const [showJump, setShowJump] = useState(false)

  const streamingActive = streaming !== null
  const dictation = useSimulatedDictation({
    sample: d.dictationSample,
    onTranscript: setText,
    onStart: () => {
      setAttachment(false)
      setAttachOpen(false)
      setToolsOpen(false)
      setPersonaOpen(false)
    },
  })
  const { listening, level, start: startDictation, stop: stopDictation } = dictation
  const showSuggestions = suggestions.length > 0

  const scrollToBottom = (behavior: ScrollBehavior = 'auto') => {
    const node = scrollRef.current
    if (!node) return
    node.scrollTo({ top: node.scrollHeight, behavior })
    pinnedRef.current = true
    setShowJump(false)
  }

  const onScroll = () => {
    const node = scrollRef.current
    if (!node) return
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight
    const nearBottom = distance < 64
    pinnedRef.current = nearBottom
    setShowJump(!nearBottom)
  }

  useLayoutEffect(() => {
    // On a saved thread, pin the latest reply's first line to the top like the
    // real app; drafts and very short chats stay at the bottom.
    const container = scrollRef.current
    if (!container) return
    const assistantRows = container.querySelectorAll<HTMLElement>('[data-role="assistant"]')
    const latest = assistantRows[assistantRows.length - 1]
    if (latest) {
      const top =
        latest.getBoundingClientRect().top -
        container.getBoundingClientRect().top +
        container.scrollTop
      container.scrollTop = Math.max(0, top - 12)
      const distance = container.scrollHeight - container.scrollTop - container.clientHeight
      pinnedRef.current = distance < 64
      setShowJump(distance >= 64)
    } else {
      scrollToBottom('auto')
    }
    // Reset per thread: ChatPane is keyed by threadKey in the parent.
  }, [threadKey])

  useEffect(() => {
    if (!pinnedRef.current) return
    scrollToBottom(streamingActive ? 'auto' : 'smooth')
  }, [messages.length, streaming?.shown, streamingActive])

  useEffect(() => {
    const node = textareaRef.current
    if (!node) return
    node.style.height = 'auto'
    node.style.height = `${Math.min(node.scrollHeight, 112)}px`
  }, [text])

  useEffect(() => {
    if (!attachOpen && !toolsOpen && !personaOpen) return
    const close = (event: Event) => {
      const target = event.target
      if (!(target instanceof Element) || target.closest('[data-demo-menu-root]')) return
      setAttachOpen(false)
      setToolsOpen(false)
      setPersonaOpen(false)
    }
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setAttachOpen(false)
      setToolsOpen(false)
      setPersonaOpen(false)
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('keydown', onKey)
    }
  }, [attachOpen, toolsOpen, personaOpen])

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    }
  }, [])

  const canSend = text.trim().length > 0 || attachment
  const sendDisabled = !canSend || streamingActive || listening

  const submit = () => {
    if (sendDisabled) return
    const value = text.trim() || d.attachmentPrompt
    const hadAttachment = attachment
    setText('')
    setAttachment(false)
    setAttachOpen(false)
    setToolsOpen(false)
    setPersonaOpen(false)
    pinnedRef.current = true
    onSend({ text: value, hasAttachment: hadAttachment })
    haptic('tap')
  }

  const onFormSubmit = (event: FormEvent) => {
    event.preventDefault()
    submit()
  }

  const onTextKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey) return
    if (event.nativeEvent.isComposing) return
    event.preventDefault()
    submit()
  }

  const copyReply = (message: DemoMessage) => {
    void navigator.clipboard?.writeText(demoTextToPlain(message.text)).catch(() => undefined)
    setCopiedId(message.id)
    haptic('success')
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current)
    copyTimerRef.current = window.setTimeout(() => setCopiedId(null), 1600)
  }

  const lastAssistantId = (() => {
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      if (messages[index]?.role === 'assistant') return messages[index]?.id ?? null
    }
    return null
  })()

  const streamingPersona = streaming ? demoPersonaById(streaming.personaId) : null

  return (
    <div
      data-slot="landing-demo-chat"
      className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
    >
      <div className="relative flex min-h-0 flex-1 flex-col">
        <div
          ref={scrollRef}
          data-slot="demo-transcript"
          role="log"
          aria-label={copy.chat.transcriptLabel}
          onScroll={onScroll}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-6 sm:py-5 [scrollbar-width:thin]"
        >
          {messages.length === 0 && isDraft ? (
            <div
              data-slot="landing-demo-empty"
              className="mx-auto flex min-h-full w-full max-w-[640px] flex-col items-center justify-center gap-4 py-6 text-center"
            >
              <PersonaAvatar
                persona={persona}
                size="lg"
                interactive
                className="size-16"
              />
              <div className="min-w-0">
                <p className="font-hand text-xs font-bold tracking-wide text-muted-foreground uppercase">
                  {d.draftKicker}
                </p>
                <h2 className="mt-1 font-display text-xl leading-tight text-foreground sm:text-2xl">
                  {persona.id === 'nini' ? d.draftGreeting : persona.greeting}
                </h2>
              </div>
              <div
                data-slot="landing-demo-draft-prompts"
                className="grid w-full max-w-md gap-2"
              >
                {copy.landing.dashboard.draftSuggestions.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSend({ text: prompt, hasAttachment: false })}
                    className="group flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-left text-sm font-medium text-card-foreground shadow-sm transition-[transform,border-color,background-color] duration-150 hover:-translate-y-0.5 hover:border-foreground/30 hover:bg-accent motion-reduce:transition-none"
                  >
                    <span className="min-w-0 wrap-break-word">{prompt}</span>
                    <ArrowUpIcon
                      aria-hidden="true"
                      className="size-3.5 shrink-0 rotate-45 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                    />
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-[740px] flex-col gap-5">
              {messages.map((message, index) => {
                if (message.role === 'user') {
                  return (
                    <Message
                      key={message.id}
                      align="end"
                      data-role="user"
                      data-message-id={message.id}
                      className="min-w-0"
                    >
                      <MessageContent className="min-w-0 items-end gap-1">
                        <StickyNote
                          align="end"
                          tilt={index % 2 === 0 ? 'right' : 'left'}
                          animate={index === messages.length - 1}
                          accent="tape"
                          contentClassName="min-w-0 text-[13px] leading-relaxed [overflow-wrap:anywhere] sm:text-sm"
                        >
                          <span className="block min-w-0 whitespace-pre-wrap break-words">
                            {message.text}
                          </span>
                        </StickyNote>
                        {message.time ? (
                          <MessageFooter className="px-0">
                            <time
                              data-slot="demo-turn-time"
                              className="font-hand text-[11px] leading-none text-muted-foreground"
                            >
                              {message.time}
                            </time>
                          </MessageFooter>
                        ) : null}
                      </MessageContent>
                    </Message>
                  )
                }

                const speaker = demoPersonaById(message.personaId ?? 'nini')
                const isLatest = message.id === lastAssistantId && !streamingActive
                const isCopied = copiedId === message.id
                return (
                  <div key={message.id} className="flex min-w-0 flex-col gap-2">
                    <Message
                      data-role="assistant"
                      data-message-id={message.id}
                      className="min-w-0 max-sm:flex-col"
                    >
                      <MessageAvatar className="mt-1 self-start translate-y-0! sm:mt-4">
                        <PersonaAvatar persona={speaker} interactive />
                      </MessageAvatar>
                      <div
                        data-slot="demo-sheet"
                        className="ruled-sheet relative min-w-0 flex-1 rounded-lg border border-rule/70 bg-paper py-3.5 pr-3 pl-10 text-foreground sm:pr-4 sm:pl-14"
                      >
                        <MessageHeader
                          data-turn-header="true"
                          className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-0 text-xs font-medium text-muted-foreground"
                        >
                          <span className="font-display text-base leading-none text-foreground">
                            {speaker.name}
                          </span>
                          <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                            {personaRoleLine(speaker)}
                          </span>
                          {message.time ? (
                            <time
                              className="ml-auto shrink-0 font-hand text-[11px] leading-none text-muted-foreground"
                              data-slot="demo-turn-time"
                            >
                              {message.time}
                            </time>
                          ) : null}
                        </MessageHeader>
                        <DemoProse text={message.text} className="mt-1.5" />
                        {isLatest ? (
                          <div
                            data-slot="demo-stamps"
                            role="group"
                            aria-label={copy.stamps.ariaLabel}
                            className="mt-3 flex flex-wrap items-center gap-1.5"
                          >
                            {copy.landing.demo.chat.stamps.map((stamp, stampIndex) => {
                              const active = stamped === stampIndex
                              return (
                                <button
                                  key={stamp}
                                  type="button"
                                  aria-pressed={active}
                                  title={
                                    copy.landing.demo.chat.stampReplies[stampIndex] ?? stamp
                                  }
                                  onClick={() => {
                                    setStamped((value) =>
                                      value === stampIndex ? null : stampIndex,
                                    )
                                    haptic('tap')
                                  }}
                                  className={cn(
                                    'inline-flex min-h-8 items-center justify-center rounded-full border-2 border-foreground/80 px-2.5 py-0.5 font-hand text-[11px] leading-none font-bold shadow-ink transition-[transform,box-shadow] duration-150 motion-reduce:transition-none sm:text-xs',
                                    STAMP_TONES[stampIndex % STAMP_TONES.length],
                                    active
                                      ? 'translate-x-0.5 translate-y-0.5 shadow-none ring-2 ring-foreground/40'
                                      : 'hover:-translate-y-0.5',
                                  )}
                                >
                                  {stamp}
                                </button>
                              )
                            })}
                          </div>
                        ) : null}
                        <MessageFooter className="mt-2 flex min-w-0 flex-wrap items-center gap-1 px-0">
                          <button
                            type="button"
                            aria-label={isCopied ? d.copied : d.copyLabel}
                            title={isCopied ? d.copied : d.copyLabel}
                            onClick={() => copyReply(message)}
                            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11px] font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none"
                          >
                            {isCopied ? (
                              <CheckIcon aria-hidden="true" className="size-3.5 text-success" />
                            ) : (
                              <CopyIcon aria-hidden="true" className="size-3.5" />
                            )}
                            <span>{isCopied ? d.copied : d.copyLabel}</span>
                          </button>
                          <VoiceSampleButton
                            playKey={`landing-reply:${message.id}`}
                            src={personaSampleSrc(speaker)}
                            name={speaker.name}
                            label={d.voiceLabel}
                            stopLabel={copy.voice.stop}
                            variant="app"
                            showBars
                            title={d.voiceSampleNote}
                          />
                        </MessageFooter>
                      </div>
                    </Message>

                    {isLatest && showSuggestions ? (
                      <div
                        data-slot="demo-followups"
                        className="flex min-w-0 flex-wrap items-center gap-2 pl-0 sm:pl-14"
                      >
                        <span className="mr-0.5 font-hand text-xs font-bold text-muted-foreground">
                          {d.suggestionsLabel}
                        </span>
                        {suggestions.map((suggestion, suggestionIndex) => (
                          <button
                            key={suggestion}
                            type="button"
                            onClick={() => {
                              pinnedRef.current = true
                              onSend({ text: suggestion, hasAttachment: false })
                              haptic('tap')
                            }}
                            className={cn(
                              'inline-flex min-h-9 max-w-full items-center justify-center rounded-lg border-2 border-foreground/80 px-2.5 py-1 font-hand text-xs leading-snug font-bold text-foreground shadow-ink transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none',
                              suggestionIndex % 2 === 0 ? 'bg-sticky' : 'bg-hl-1/80',
                            )}
                          >
                            <span className="min-w-0 wrap-break-word">{suggestion}</span>
                          </button>
                        ))}
                        <button
                          type="button"
                          data-slot="demo-followup-quiz"
                          onClick={() => onOpenTool('quiz')}
                          className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border-2 border-foreground/80 bg-primary px-2.5 py-1 font-hand text-xs leading-none font-bold text-primary-foreground shadow-ink transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none"
                        >
                          <ListChecksIcon aria-hidden="true" className="size-3.5" />
                          {d.followUpQuiz}
                        </button>
                      </div>
                    ) : null}
                  </div>
                )
              })}

              {streaming && streamingPersona ? (
                <Message
                  data-role="assistant"
                  data-streaming="true"
                  data-slot="demo-streaming-reply"
                  aria-busy="true"
                  className="min-w-0 max-sm:flex-col"
                >
                  <MessageAvatar className="mt-1 self-start translate-y-0! sm:mt-4">
                    <PersonaAvatar persona={streamingPersona} thinking interactive />
                  </MessageAvatar>
                  <div
                    data-slot="demo-sheet"
                    className="ruled-sheet relative min-w-0 flex-1 rounded-lg border border-rule/70 bg-paper py-3.5 pr-3 pl-10 text-foreground sm:pr-4 sm:pl-14"
                  >
                    <MessageHeader
                      data-turn-header="true"
                      className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 px-0 text-xs font-medium text-muted-foreground"
                    >
                      <span className="font-display text-base leading-none text-foreground">
                        {streamingPersona.name}
                      </span>
                      <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                        {personaRoleLine(streamingPersona)}
                      </span>
                    </MessageHeader>
                    {streaming.shown.length > 0 ? (
                      <DemoProse text={streaming.shown} className="mt-1.5" />
                    ) : (
                      <p className="mt-2 flex items-center gap-2 font-hand text-xs font-bold text-muted-foreground">
                        <span
                          aria-hidden="true"
                          className="ld-thinking-dots inline-flex items-center gap-1"
                        >
                          <span className="size-1.5 rounded-full bg-primary" />
                          <span className="size-1.5 rounded-full bg-primary" />
                          <span className="size-1.5 rounded-full bg-primary" />
                        </span>
                        {d.thinking}
                      </p>
                    )}
                  </div>
                </Message>
              ) : null}
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-5 bg-linear-to-b from-background to-background/0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-linear-to-t from-background to-background/0"
        />

        {showJump ? (
          <button
            type="button"
            data-slot="demo-jump-latest"
            onClick={() => scrollToBottom(reduced ? 'auto' : 'smooth')}
            className="absolute right-3 bottom-3 z-20 inline-flex min-h-10 items-center gap-1.5 rounded-md border-2 border-foreground/80 bg-sticky px-3 font-hand text-xs font-bold text-foreground shadow-ink transition-transform hover:-translate-y-0.5 motion-reduce:transition-none sm:right-5"
          >
            <ArrowDownIcon aria-hidden="true" className="size-3.5" />
            {d.jumpLatest}
          </button>
        ) : null}
      </div>

      <div
        data-slot="demo-composer-bar"
        className="relative z-20 shrink-0 border-t border-border bg-background px-3 pt-2 pb-3 sm:px-5 sm:pb-4"
      >
        <form
          data-slot="demo-composer"
          onSubmit={onFormSubmit}
          className="mx-auto w-full max-w-[740px]"
        >
          <div className="rounded-xl border border-input bg-card text-card-foreground shadow-sm transition-[border-color,box-shadow] duration-150 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25 motion-reduce:transition-none">
            {attachment ? (
              <div className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-2">
                <span className="inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg border border-border bg-background px-2 text-xs font-medium text-foreground">
                  <FileTextIcon aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  <span className="max-w-40 truncate">{d.attachName}</span>
                  <button
                    type="button"
                    aria-label={d.attachRemove}
                    title={d.attachRemove}
                    onClick={() => setAttachment(false)}
                    className="-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                  >
                    <XIcon aria-hidden="true" className="size-3.5" />
                  </button>
                </span>
                <span className="truncate font-hand text-[11px] font-bold text-muted-foreground">
                  {d.attachReady}
                </span>
              </div>
            ) : null}

            <textarea
              ref={textareaRef}
              id="landing-demo-input"
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onTextKeyDown}
              readOnly={listening}
              aria-label={d.inputLabel}
              placeholder={d.composerPlaceholder}
              rows={1}
              enterKeyHint="send"
              className="block max-h-28 min-h-11 w-full resize-none bg-transparent px-3 pt-2.5 pb-1 text-base leading-relaxed text-foreground outline-none placeholder:text-muted-foreground read-only:opacity-70 sm:text-sm"
            />

            <div className="flex min-w-0 items-center gap-1 px-1.5 pb-1.5 sm:gap-1.5 sm:px-2 sm:pb-2">
              <div
                data-demo-menu-root
                className={cn('relative shrink-0', listening && 'hidden')}
              >
                <button
                  type="button"
                  data-slot="demo-attach"
                  aria-label={d.attachLabel}
                  title={d.attachLabel}
                  aria-expanded={attachOpen}
                  onClick={() => {
                    setAttachOpen((value) => !value)
                    setToolsOpen(false)
                    setPersonaOpen(false)
                  }}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
                >
                  <PlusIcon aria-hidden="true" className="size-4" />
                </button>
                {attachOpen ? (
                  <div
                    role="menu"
                    aria-label={d.attachMenuLabel}
                    className="ld-menu-in absolute bottom-full left-0 z-30 mb-2 w-48 rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                  >
                    <p className="px-2 pt-1 pb-1.5 font-hand text-[11px] font-bold text-muted-foreground">
                      {d.attachMenuLabel}
                    </p>
                    {d.attachOptions.map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAttachment(true)
                          setAttachOpen(false)
                          requestAnimationFrame(() => textareaRef.current?.focus())
                        }}
                        className="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 text-left text-sm text-popover-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
                      >
                        <PlusIcon aria-hidden="true" className="size-3.5 shrink-0" />
                        {option}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>

              <div
                data-demo-menu-root
                className={cn('relative shrink-0', listening && 'hidden')}
              >
                <button
                  type="button"
                  data-slot="demo-tools"
                  aria-label={d.toolsLabel}
                  title={d.toolsLabel}
                  aria-expanded={toolsOpen}
                  onClick={() => {
                    setToolsOpen((value) => !value)
                    setAttachOpen(false)
                    setPersonaOpen(false)
                  }}
                  className="inline-flex size-11 items-center justify-center rounded-full border border-border bg-background text-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring sm:size-9"
                >
                  <WrenchIcon aria-hidden="true" className="size-3.5" />
                </button>
                {toolsOpen ? (
                  <div
                    role="menu"
                    aria-label={d.toolsMenuLabel}
                    className="ld-menu-in absolute bottom-full left-0 z-30 mb-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                  >
                    <p className="px-2 pt-1 pb-1.5 font-hand text-[11px] font-bold text-muted-foreground">
                      {d.toolsMenuLabel}
                    </p>
                    {TOOL_MENU_ITEMS.map((item) => {
                      const Icon = item.icon
                      return (
                        <button
                          key={item.tab}
                          type="button"
                          role="menuitem"
                          data-slot={`demo-tool-${item.tab}`}
                          onClick={() => {
                            setToolsOpen(false)
                            onOpenTool(item.tab)
                          }}
                          className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground"
                        >
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                            <Icon aria-hidden="true" className="size-3.5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-xs leading-tight font-semibold">
                              {item.label}
                            </span>
                            <span className="mt-0.5 block truncate text-[10px] leading-tight text-muted-foreground">
                              {item.hint}
                            </span>
                          </span>
                        </button>
                      )
                    })}
                  </div>
                ) : null}
              </div>

              <div className="ml-auto flex min-w-0 items-center gap-1 sm:gap-1.5">
                <div
                  data-demo-menu-root
                  className={cn(
                    'relative hidden shrink-0 sm:block',
                    listening && 'hidden md:block',
                  )}
                >
                  <button
                    type="button"
                    data-slot="demo-persona-picker"
                    aria-label={`${d.personaAria}: ${persona.name}`}
                    aria-expanded={personaOpen}
                    title={d.personaAria}
                    onClick={() => {
                      setPersonaOpen((value) => !value)
                      setAttachOpen(false)
                      setToolsOpen(false)
                    }}
                    className="inline-flex h-11 max-w-36 items-center gap-1.5 rounded-full border border-border bg-background py-1 pr-2 pl-1 text-xs font-medium text-foreground outline-none transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring sm:h-9"
                  >
                    <PersonaAvatar persona={persona} size="sm" className="size-7" />
                    <span className="min-w-0 truncate">{persona.name}</span>
                    <ChevronDownIcon
                      aria-hidden="true"
                      className="size-3 shrink-0 text-muted-foreground"
                    />
                  </button>
                  {personaOpen ? (
                    <div
                      role="menu"
                      aria-label={d.personaMenuLabel}
                      className="ld-menu-in absolute right-0 bottom-full z-30 mb-2 w-64 max-w-[calc(100vw-2.5rem)] rounded-xl border border-border bg-popover p-1.5 text-popover-foreground shadow-lg"
                    >
                      <p className="px-2 pt-1 pb-1.5 font-hand text-[11px] font-bold text-muted-foreground">
                        {d.personaMenuLabel}
                      </p>
                      {BUILT_IN_PERSONAS.map((option) => {
                        const selected = option.id === persona.id
                        return (
                          <button
                            key={option.id}
                            type="button"
                            role="menuitemradio"
                            aria-checked={selected}
                            data-slot="demo-persona-option"
                            data-persona-id={option.id}
                            onClick={() => {
                              onSelectPersona(option.id)
                              setPersonaOpen(false)
                            }}
                            className={cn(
                              'flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-accent hover:text-accent-foreground',
                              selected && 'bg-accent/70',
                            )}
                          >
                            <PersonaAvatar
                              persona={option}
                              size="sm"
                              className="size-8 shrink-0"
                            />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-xs leading-tight font-semibold">
                                {option.name}
                              </span>
                              <span className="mt-0.5 block truncate text-[10px] leading-tight text-muted-foreground">
                                {option.tagline}
                              </span>
                            </span>
                            {selected ? (
                              <CheckIcon
                                aria-hidden="true"
                                className="size-3.5 shrink-0 text-primary"
                              />
                            ) : null}
                          </button>
                        )
                      })}
                    </div>
                  ) : null}
                </div>

                <span
                  data-slot="demo-tier-chip"
                  title={d.tierAria}
                  aria-label={d.tierAria}
                  className={cn(
                    'hidden h-9 shrink-0 items-center gap-1 rounded-full border border-border bg-background px-2.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground sm:inline-flex',
                    listening && 'hidden',
                  )}
                >
                  <SparklesIcon aria-hidden="true" className="size-3 shrink-0" />
                  {d.tierLabel}
                </span>

                <DemoMicPill
                  listening={listening}
                  level={level}
                  onStart={() => {
                    if (streamingActive) return
                    startDictation()
                    haptic('tap')
                  }}
                  onStop={() => {
                    stopDictation()
                    requestAnimationFrame(() => textareaRef.current?.focus())
                  }}
                  labels={{
                    start: d.micHover,
                    stop: d.stopLabel,
                    listening: d.listeningHover,
                  }}
                  disabled={streamingActive}
                  dataSlot="landing-demo-mic"
                />

                {streamingActive ? (
                  <button
                    type="button"
                    data-slot="demo-stop-stream"
                    aria-label={d.stopReplyLabel}
                    title={d.stopReplyLabel}
                    onClick={onStopStreaming}
                    className="inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:size-9"
                  >
                    <SquareIcon aria-hidden="true" className="size-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    data-slot="demo-send"
                    aria-label={d.sendAria}
                    title={d.sendLabel}
                    disabled={sendDisabled}
                    className={cn(
                      'inline-flex size-11 shrink-0 items-center justify-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:size-9',
                      sendDisabled
                        ? 'cursor-not-allowed bg-muted text-muted-foreground/60'
                        : 'bg-primary text-primary-foreground hover:bg-primary/90',
                    )}
                  >
                    <ArrowUpIcon aria-hidden="true" className="size-4" strokeWidth={2.6} />
                  </button>
                )}
              </div>
            </div>
          </div>

          {listening ? (
            <p
              data-slot="demo-mic-note"
              className="mt-1.5 px-1 text-center font-hand text-[10px] leading-snug font-bold text-muted-foreground"
            >
              {d.micDemoNote}
            </p>
          ) : null}
        </form>
      </div>
    </div>
  )
}
