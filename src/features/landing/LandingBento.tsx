// Tools bento grid: app-faithful previews of each tool (chat ruled sheet,
// exam centre, mini game player, revision chits and the flip-card deck) with
// hover spotlight and CTAs that open the matching tab in the live hero demo.
import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowRightIcon,
  ArrowUpIcon,
  CheckIcon,
  ClockIcon,
  Gamepad2Icon,
  GraduationCapIcon,
  MessageSquareIcon,
  NotebookPenIcon,
  SparklesIcon,
  SquareStackIcon,
  StarIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { personaSampleSrc } from '@shared/voices'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { haptic } from '@/lib/motion'
import { useLandingDemo, type DemoTab } from './demo-context'
import { demoPersona } from './demo/shared'
import { Highlight, PaperSheet } from './demo/app-ui'
import { useSpotlight } from './landing-hooks'
import { Reveal, SectionHead } from './LandingSections'
import { VoiceSampleButton } from './VoiceSampleButton'

function BentoCard({
  tool,
  children,
  className,
}: {
  tool: DemoTab
  children: ReactNode
  className?: string
}) {
  const { ref, onPointerMove } = useSpotlight<HTMLElement>()
  return (
    <article
      ref={ref}
      onPointerMove={onPointerMove}
      data-slot="landing-tool-card"
      data-tool={tool}
      className={cn(
        'ld-card group relative flex h-full min-w-0 flex-col overflow-hidden border border-ld-line p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-ld-ink/25 hover:shadow-[0_24px_48px_-32px_rgba(16,34,82,0.45)] sm:p-7',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="ld-spot-glow pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      <div className="relative z-10 flex h-full min-w-0 flex-col gap-5">{children}</div>
    </article>
  )
}

function ToolCardHead({
  icon,
  tone,
  title,
  body,
  tag,
}: {
  icon: ReactNode
  tone: string
  title: string
  body: string
  tag: string
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 sm:gap-4">
      <span
        className={cn(
          'flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-transform duration-200 group-hover:-rotate-6 group-hover:scale-105',
          tone,
        )}
      >
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-xl leading-tight font-semibold tracking-[-0.03em] sm:text-2xl">
            {title}
          </h3>
          <span className="inline-flex shrink-0 items-center rounded-full border border-ld-line bg-white px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
            {tag}
          </span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-ld-muted sm:text-[15px]">{body}</p>
      </div>
    </div>
  )
}

function PreviewButton({
  label,
  tool,
  tone = 'hover:bg-ld-lemon',
}: {
  label: string
  tool: DemoTab
  tone?: string
}) {
  const { openTab } = useLandingDemo()
  return (
    <button
      type="button"
      data-slot="landing-preview-cta"
      data-tool-cta={tool}
      onClick={() => {
        openTab(tool)
        haptic('tap')
      }}
      className={cn(
        'inline-flex min-h-11 w-full items-center justify-between gap-1.5 rounded-full border-2 border-ld-ink bg-white px-4 text-xs font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0 active:shadow-[1px_1px_0_var(--ld-ink)]',
        tone,
      )}
    >
      {label}
      <ArrowRightIcon
        aria-hidden="true"
        className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
      />
    </button>
  )
}

function DoubtBento() {
  const t = copy.landing.tools
  const m = t.mocks.doubt
  const chat = copy.landing.demo.chat
  const nini = demoPersona('nini')
  const ladder = t.ladder
  return (
    <BentoCard tool="chat">
      <ToolCardHead
        icon={<MessageSquareIcon aria-hidden="true" className="size-5" />}
        tone="bg-ld-lemon"
        title={t.cards.doubt.title}
        body={t.cards.doubt.body}
        tag={t.tags.doubt}
      />

      <div className="my-auto flex min-w-0 flex-col gap-2.5 rounded-[24px] border border-ld-line bg-white p-3.5 shadow-[0_18px_38px_-30px_rgba(16,34,82,0.55)] sm:p-4">
        <div className="flex items-center gap-2">
          <PersonaAvatar persona={nini} size="sm" interactive className="shrink-0" />
          <div className="min-w-0">
            <p className="font-hand text-xs leading-none font-bold">{chat.coach}</p>
            <p className="mt-1 font-mono text-[9px] tracking-wide text-ld-muted uppercase">
              {copy.landing.hero.tabHints.chat}
            </p>
          </div>
          <span className="ml-auto hidden shrink-0 items-center gap-1 rounded-full border border-ld-line bg-ld-card/70 px-2.5 py-1 font-hand text-[10px] font-bold text-ld-muted sm:inline-flex">
            <SparklesIcon aria-hidden="true" className="size-3 text-ld-blue" />
            {ladder.label}
          </span>
        </div>

        <div className="flex justify-end">
          <p className="ld-sticky max-w-[82%] rotate-[-0.3deg] px-2.5 py-1.5 text-xs leading-snug font-semibold sm:text-[13px]">
            {m.user}
          </p>
        </div>

        <PaperSheet className="py-2.5 pr-2.5 pl-12 sm:pl-14">
          <p className="font-hand text-[9px] font-bold tracking-[0.08em] text-[#c9435a] uppercase">
            {chat.replyKicker}
          </p>
          <p className="ld-sheet-prose mt-0.5 text-xs leading-[1.7rem] font-medium sm:text-[13px]">
            {m.answer.split(' ').map((word, index) =>
              word === 'current' ? (
                <Highlight key={index}>{word} </Highlight>
              ) : (
                `${word} `
              ),
            )}
          </p>
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-md border-2 border-ld-ink bg-ld-lemon px-2 py-0.5 font-mono text-[11px] font-bold shadow-[2px_2px_0_var(--ld-ink)]">
            <span className="font-hand text-[10px] font-bold">{t.tags.formulaTag}</span>
            {m.hook}
          </p>
        </PaperSheet>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex min-h-8 items-center rounded-full border-2 border-ld-ink bg-ld-mint px-2.5 font-hand text-[11px] font-bold text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] -rotate-2">
            {m.chips[0]} 😎
          </span>
          <span className="inline-flex min-h-8 items-center rounded-full border-2 border-ld-ink bg-ld-blue px-2.5 font-hand text-[11px] font-bold text-white shadow-[2px_2px_0_var(--ld-ink)] rotate-1">
            {m.chips[1]} 🥲
          </span>
          <span className="ld-stamp hidden min-h-8 bg-ld-pink sm:inline-flex">
            {t.tags.memoryTag}
          </span>
          <VoiceSampleButton
            playKey="landing-bento-doubt"
            src={personaSampleSrc(nini)}
            name={nini.name}
            label={copy.voice.preview}
            stopLabel={copy.voice.stop}
            variant="landing"
            showBars
            className="ml-auto"
          />
        </div>

        <div>
          <p className="font-mono text-[9px] font-semibold tracking-[0.12em] text-ld-muted uppercase">
            {ladder.label}
          </p>
          <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {ladder.steps.map((step, index) => (
              <div
                key={step}
                className={cn(
                  'flex min-h-8 min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[10px] leading-tight font-semibold transition-colors duration-200',
                  index === 0
                    ? 'border-ld-ink bg-ld-lemon shadow-[1.5px_1.5px_0_var(--ld-ink)]'
                    : 'border-ld-line bg-ld-card/60 group-hover:border-ld-ink/20 group-hover:bg-white',
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex size-4 shrink-0 items-center justify-center rounded-full border border-ld-ink/45 bg-white font-mono text-[8px] font-bold"
                >
                  {index + 1}
                </span>
                <span className="min-w-0">{step}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <PreviewButton label={t.ctas.doubt} tool="chat" />
    </BentoCard>
  )
}

function QuizBento() {
  const t = copy.landing.tools
  const m = t.mocks.quiz
  const sharma = demoPersona('sharma-ji-ka-beta')
  const widths = ['w-[100%]', 'w-[92%]', 'w-[84%]'] as const
  return (
    <BentoCard tool="quiz">
      <ToolCardHead
        icon={<SparklesIcon aria-hidden="true" className="size-5" />}
        tone="bg-ld-pink"
        title={t.cards.quiz.title}
        body={t.cards.quiz.body}
        tag={t.tags.quiz}
      />

      <div className="my-auto flex min-w-0 flex-col gap-2.5 rounded-[24px] border border-ld-line bg-white p-3.5 shadow-[0_18px_38px_-30px_rgba(16,34,82,0.55)] sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex items-center gap-1.5 font-hand text-xs font-bold text-[#c9435a]">
            <GraduationCapIcon aria-hidden="true" className="size-4" />
            {m.meta}
          </p>
          <span className="inline-flex items-center gap-1 rounded-full border border-ld-line bg-ld-card/70 px-2 py-1 font-mono text-[10px] font-bold text-ld-muted">
            <ClockIcon aria-hidden="true" className="size-3" />
            {m.time}
          </span>
        </div>

        <div className="mt-1 flex items-center justify-between gap-2">
          <p className="min-w-0 truncate text-sm font-bold tracking-tight">{m.title}</p>
          <span className="shrink-0 rounded-full border border-[#2b8b5e]/30 bg-[#dff5e8] px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#145737]">
            {m.pct}
          </span>
        </div>

        <div className="flex items-center gap-1.5" aria-hidden="true">
          {[0, 1, 2, 3, 4].map((dot) => (
            <span
              key={dot}
              className={cn(
                'h-2 flex-1 rounded-full transition-colors duration-300',
                dot < 5 ? 'bg-ld-blue' : 'bg-ld-ink/10',
              )}
            />
          ))}
        </div>

        <div className="flex items-center gap-3 rounded-2xl bg-ld-card p-3">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-lemon font-mono text-sm font-bold shadow-[2px_2px_0_var(--ld-ink)]">
            5/5
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm leading-snug font-semibold">{t.tags.scoreLine}</p>
            <p className="mt-0.5 text-xs leading-snug text-ld-muted">{m.note}</p>
          </div>
          <div className="hidden shrink-0 flex-col items-center gap-0.5 sm:flex">
            <PersonaAvatar persona={sharma} size="sm" interactive />
            <span className="font-hand text-[9px] leading-none font-bold whitespace-nowrap text-ld-muted">
              {sharma.name}
            </span>
          </div>
        </div>

        <div className="grid gap-1.5">
          {m.bars.map((bar, index) => (
            <div key={bar} className="flex items-center gap-2">
              <span className="w-14 shrink-0 font-mono text-[9px] font-semibold tracking-wide text-ld-muted uppercase">
                {bar}
              </span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-ld-card">
                <span
                  className={cn(
                    'block h-full rounded-full bg-ld-ink/75 transition-[width] duration-500 group-hover:w-full',
                    widths[index % widths.length],
                    index === 0 && 'bg-ld-blue',
                    index === 1 && 'bg-ld-pink',
                    index === 2 && 'bg-ld-mint',
                  )}
                />
              </span>
            </div>
          ))}
        </div>
      </div>

      <PreviewButton label={t.ctas.quiz} tool="quiz" tone="hover:bg-ld-pink/60" />
    </BentoCard>
  )
}

function GameBento() {
  const t = copy.landing.tools
  const m = t.mocks.game
  const jugaadu = demoPersona('jugaadu-senior')
  return (
    <BentoCard tool="game">
      <ToolCardHead
        icon={<Gamepad2Icon aria-hidden="true" className="size-5" />}
        tone="bg-ld-sky"
        title={t.cards.game.title}
        body={t.cards.game.body}
        tag={t.tags.game}
      />

      <div className="my-auto flex min-w-0 flex-col overflow-hidden rounded-[24px] border-2 border-ld-ink/15 bg-[linear-gradient(135deg,#fff4c7_0%,#ffffff_55%,#dff3ff_100%)] shadow-[0_18px_38px_-30px_rgba(16,34,82,0.55)]">
        <div className="flex items-center justify-between gap-2 border-b border-ld-ink/10 bg-white/70 px-3.5 py-2.5">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <PersonaAvatar persona={jugaadu} size="sm" interactive className="shrink-0" />
            <div className="min-w-0">
              <p className="font-mono text-[9px] leading-none font-semibold tracking-wide text-ld-muted uppercase">
                {jugaadu.name}
              </p>
              <p className="mt-1 min-w-0 font-hand text-sm leading-tight font-bold wrap-break-word">
                {m.title}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border-2 border-ld-ink bg-ld-pink px-2.5 py-1 font-mono text-[10px] font-bold">
            {m.round}
          </span>
        </div>

        <div className="p-3.5">
          <div className="rounded-2xl border border-ld-ink/12 bg-white/80 p-3">
            <p className="font-mono text-lg leading-none font-extrabold tracking-tight sm:text-xl">
              {m.prompt}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 border-[#1d7a50] bg-[#c9f1dc] px-3 text-sm font-bold text-[#114d33] shadow-[2px_2px_0_#1d7a50] transition-transform duration-200 group-hover:-translate-y-0.5">
                <CheckIcon aria-hidden="true" className="size-4" />
                {m.option}
              </span>
              <span className="inline-flex min-h-10 items-center rounded-xl border-2 border-ld-ink/12 bg-white/60 px-3 font-mono text-sm font-bold text-ld-muted line-through opacity-70">
                5/16
              </span>
              <span className="ld-stamp ml-auto hidden bg-white sm:inline-flex">{t.tags.streak}</span>
            </div>
            <p className="mt-2.5 rounded-xl border border-[#1d7a50]/25 bg-[#effaf4] px-3 py-2 text-xs leading-relaxed text-[#114d33] sm:text-[13px]">
              {m.good}
            </p>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((star) => (
                <StarIcon
                  key={star}
                  className={cn(
                    'size-4 transition-transform duration-200 group-hover:scale-110',
                    star < 3 ? 'fill-ld-lemon text-ld-ink' : 'text-ld-ink/25',
                  )}
                  style={{ transitionDelay: `${star * 30}ms` }}
                />
              ))}
            </div>
            <span className="font-hand text-[11px] font-bold text-ld-muted">
              {t.tags.firstTry}
            </span>
          </div>
        </div>
      </div>

      <PreviewButton label={t.ctas.game} tool="game" tone="hover:bg-ld-sky/60" />
    </BentoCard>
  )
}

function RevisionBento() {
  const t = copy.landing.tools
  const m = t.mocks.revision
  const dadi = demoPersona('dadi')
  const filmy = demoPersona('filmy-bhai')
  return (
    <BentoCard tool="cheatsheet">
      <ToolCardHead
        icon={<NotebookPenIcon aria-hidden="true" className="size-5" />}
        tone="bg-ld-mint"
        title={t.cards.revision.title}
        body={t.cards.revision.body}
        tag={t.tags.revision}
      />

      <div className="my-auto grid min-w-0 gap-3 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-[20px] border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[3px_3px_0_var(--ld-ink)]">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 font-hand text-xs leading-tight font-bold text-ld-muted">
              {m.cheatTitle}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <span className="hidden font-hand text-[9px] font-bold text-ld-muted sm:inline">
                {dadi.name}
              </span>
              <PersonaAvatar persona={dadi} size="sm" interactive />
            </span>
          </div>
          <div aria-hidden="true" className="h-1.5 w-full rounded-full bg-ld-lemon" />
          <ul className="flex flex-col gap-1.5">
            {m.cheatLines.map((line) => (
              <li
                key={line}
                className="flex items-start gap-1.5 rounded-md border border-ld-line bg-ld-card/70 px-2 py-1 font-mono text-[11px] leading-snug font-semibold transition-colors duration-200 group-hover:border-ld-ink/10 group-hover:bg-ld-lemon/25"
              >
                <span
                  aria-hidden="true"
                  className="mt-1 size-1.5 shrink-0 rounded-full bg-[#c9435a]"
                />
                <span className="min-w-0 wrap-break-word">{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-auto font-hand text-[11px] font-bold text-ld-muted">
            {t.tags.cheatMeta}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2 rounded-[20px] border-2 border-ld-ink bg-[linear-gradient(135deg,#dff3ff_0%,#fffdf5_55%,#ffeeb0_100%)] p-3 shadow-[3px_3px_0_var(--ld-ink)]">
          <div className="flex items-center justify-between gap-2">
            <span className="min-w-0 font-hand text-xs leading-tight font-bold text-ld-muted">
              {m.visualTitle}
            </span>
            <span className="flex shrink-0 items-center gap-1">
              <span className="font-hand text-[9px] font-bold text-ld-muted">Filmy</span>
              <PersonaAvatar persona={filmy} size="sm" interactive />
            </span>
          </div>
          <p className="rounded-lg bg-ld-ink px-2 py-1.5 text-[10px] leading-snug font-semibold text-white">
            {copy.landing.demo.visual.bigIdea}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {m.visualLines.map((line, index) => (
              <span
                key={line}
                className={cn(
                  'rounded-lg border border-ld-ink/15 px-2 py-1 font-mono text-[11px] font-bold transition-transform duration-200 group-hover:-translate-y-0.5',
                  index === 0 && 'bg-ld-sky/70',
                  index === 1 && 'bg-ld-pink/70',
                  index === 2 && 'bg-ld-mint/80',
                )}
                style={{ transitionDelay: `${index * 35}ms` }}
              >
                {line}
              </span>
            ))}
          </div>
          <p className="rounded-lg border border-dashed border-ld-ink/30 bg-white/80 px-2 py-1.5 text-[11px] leading-snug font-medium">
            {copy.landing.demo.visual.trap}
          </p>
          <p className="mt-auto font-hand text-[11px] font-bold text-ld-muted">
            {t.tags.visualMeta}
          </p>
        </div>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <PreviewButton label={t.ctas.cheatsheet} tool="cheatsheet" tone="hover:bg-ld-mint/70" />
        <PreviewButton
          label={t.ctas.visual}
          tool="visual"
          tone="hover:bg-ld-lilac/70"
        />
      </div>
    </BentoCard>
  )
}

function FlashcardsBento() {
  const t = copy.landing.tools
  const m = t.mocks.flashcards
  const [flipped, setFlipped] = useState(false)
  return (
    <BentoCard tool="flashcards">
      <div className="grid min-w-0 items-center gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <div className="flex min-w-0 flex-col gap-4">
          <ToolCardHead
            icon={<SquareStackIcon aria-hidden="true" className="size-5" />}
            tone="bg-ld-peach"
            title={t.cards.flashcards.title}
            body={t.cards.flashcards.body}
            tag={t.tags.flashcards}
          />
          <div className="hidden flex-wrap items-center gap-1.5 lg:flex">
            <span className="ld-stamp bg-ld-mint">{t.tags.flashcards}</span>
            <span className="ld-stamp bg-ld-lemon">{t.tags.flashMeta}</span>
            <span className="ld-stamp bg-ld-pink">{t.tags.memoryTag}</span>
          </div>
          <div className="lg:mt-auto">
            <PreviewButton
              label={t.ctas.flashcards}
              tool="flashcards"
              tone="hover:bg-ld-peach/60"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col items-center gap-2">
          <div className="ld-flip-scene relative w-full max-w-[340px]">
            <div
              role="button"
              tabIndex={0}
              aria-pressed={flipped}
              onClick={() => {
                setFlipped((value) => !value)
                haptic('tap')
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  setFlipped((value) => !value)
                  haptic('tap')
                }
              }}
              className="ld-flip-card relative h-[196px] w-full cursor-pointer outline-none"
              data-flipped={flipped ? 'true' : 'false'}
            >
              <div
                aria-hidden={flipped ? true : undefined}
                className="ld-flip-face absolute inset-0 flex min-w-0 flex-col rounded-[1.5rem] border-[3px] border-ld-ink bg-ld-lemon p-4 text-ld-ink shadow-[5px_5px_0_var(--ld-ink)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2 border-2 border-ld-ink/60 bg-white"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-ld-ink bg-white px-2.5 py-0.5 font-hand text-xs leading-none font-bold">
                    <span aria-hidden="true" className="size-2 rounded-full border border-ld-ink bg-ld-lemon" />
                    {copy.landing.demo.flashcards.frontKicker}
                  </span>
                  <span className="rounded-full border-2 border-ld-ink bg-white px-2 py-0.5 font-mono text-[10px] font-bold uppercase">
                    {m.tag}
                  </span>
                </div>
                <p className="my-auto text-[15px] leading-snug font-bold tracking-tight wrap-break-word">
                  {m.question}
                </p>
                <p className="font-hand text-[11px] font-bold text-ld-ink/70">
                  {copy.landing.demo.flashcards.flipHint}
                </p>
              </div>
              <div
                aria-hidden={flipped ? undefined : true}
                className="ld-flip-face ld-flip-back absolute inset-0 flex min-w-0 flex-col rounded-[1.5rem] border-[3px] border-ld-ink bg-ld-mint/70 p-4 text-ld-ink shadow-[5px_5px_0_var(--ld-ink)]"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-2 left-1/2 h-5 w-16 -translate-x-1/2 -rotate-2 border-2 border-ld-ink/60 bg-white"
                />
                <span className="inline-flex items-center gap-1.5 self-start rounded-full border-2 border-ld-ink bg-white px-2.5 py-0.5 font-hand text-xs leading-none font-bold">
                  <CheckIcon aria-hidden="true" className="size-3" strokeWidth={3} />
                  {copy.landing.demo.flashcards.backKicker}
                </span>
                <p className="my-auto text-[13px] leading-snug font-semibold wrap-break-word">
                  {m.answer}
                </p>
                <p className="font-hand text-[11px] font-bold text-ld-ink/70">
                  {m.hint}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </BentoCard>
  )
}

export function ToolsSection() {
  const t = copy.landing.tools
  return (
    <section id="tools" aria-labelledby="landing-tools-title" className="ld-section">
      <div className="ld-wrap">
        <Reveal>
          <SectionHead
            kicker={t.eyebrow}
            title={t.title}
            description={t.description}
            id="landing-tools-title"
          />
        </Reveal>

        <div className="mt-10 grid min-w-0 gap-4 lg:grid-cols-12">
          <Reveal className="lg:col-span-7">
            <DoubtBento />
          </Reveal>
          <Reveal className="lg:col-span-5" delay={0.05}>
            <QuizBento />
          </Reveal>
          <Reveal className="lg:col-span-5" delay={0.05}>
            <GameBento />
          </Reveal>
          <Reveal className="lg:col-span-7" delay={0.08}>
            <RevisionBento />
          </Reveal>
          <Reveal className="lg:col-span-12" delay={0.08}>
            <FlashcardsBento />
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <p className="mt-5 flex items-center justify-center gap-2 text-center font-hand text-xs font-bold text-ld-muted sm:text-sm">
            <ArrowUpIcon aria-hidden="true" className="size-4 shrink-0 text-ld-blue" />
            {t.liveNote}
          </p>
        </Reveal>
      </div>
    </section>
  )
}
