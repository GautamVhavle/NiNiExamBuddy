// Main landing sections below the hero: statement, tools bento, teachers on a
// dusk stage, audience, study modes, local-first, steps and FAQ. Everything is
// original NiNi copy and art; Dusk's editorial rhythm (big type, soft cards,
// staged scenes) is only used as layout inspiration.
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  CheckIcon,
  FileTextIcon,
  FolderIcon,
  MessageSquareIcon,
  PlusIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { LandingDayScene, LandingDuskScene } from './LandingScenes'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import type { PersonaConfig } from '@shared/types'
import { useMotionPrefs } from '@/lib/motion'
import { PixelFlower, PixelSparkle, SquiggleDoodle } from './LandingBits'

const PERSONA_BY_ID = new Map(BUILT_IN_PERSONAS.map((persona) => [persona.id, persona]))

function builtInPersona(id: string): PersonaConfig {
  const persona = PERSONA_BY_ID.get(id)
  if (!persona) throw new Error(`Unknown built-in persona: ${id}`)
  return persona
}

function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: ReactNode
  className?: string
  delay?: number
}) {
  const { reduced } = useMotionPrefs()
  return (
    <motion.div
      className={cn('min-w-0', className)}
      initial={reduced ? false : { opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -12% 0px' }}
      transition={{
        duration: reduced ? 0 : 0.48,
        ease: [0.22, 1, 0.36, 1],
        delay: reduced ? 0 : delay,
      }}
    >
      {children}
    </motion.div>
  )
}

function SectionHead({
  kicker,
  title,
  description,
  id,
  align = 'split',
}: {
  kicker: string
  title: string
  description?: string
  id?: string
  align?: 'split' | 'center'
}) {
  if (align === 'center') {
    return (
      <div className="mx-auto flex max-w-3xl min-w-0 flex-col items-center text-center">
        <span className="ld-kicker">{kicker}</span>
        <h2 id={id} className="ld-h2 mt-5">
          {title}
        </h2>
        {description ? <p className="ld-body mt-4">{description}</p> : null}
      </div>
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl min-w-0">
        <span className="ld-kicker">{kicker}</span>
        <h2 id={id} className="ld-h2 mt-5">
          {title}
        </h2>
      </div>
      {description ? <p className="ld-body max-w-md md:pb-1">{description}</p> : null}
    </div>
  )
}

export function StatementSection() {
  const s = copy.landing.statement
  return (
    <section aria-labelledby="landing-statement-title" className="ld-section">
      <div className="ld-wrap relative">
        <PixelSparkle tone="pink" className="ld-float absolute top-1 left-2 hidden size-5 lg:block" />
        <PixelFlower tone="sky" center="lemon" className="ld-float ld-float-slow absolute right-2 bottom-0 hidden size-7 lg:block" />
        <SquiggleDoodle tone="var(--ld-lemon)" className="absolute top-4 right-14 hidden h-3 w-20 rotate-6 lg:block" />
        <Reveal className="mx-auto flex max-w-5xl flex-col items-center text-center">
          <span className="ld-kicker">{s.eyebrow}</span>
          <p
            id="landing-statement-title"
            className="mt-7 text-[clamp(34px,5.3vw,72px)] leading-[1.02] font-semibold tracking-[-0.055em] text-ld-ink"
          >
            <span>{s.lineA}</span>{' '}
            <span className="mx-1 inline-flex h-[0.86em] w-[0.86em] shrink-0 align-[-0.12em] items-center justify-center rounded-full border-[0.05em] border-ld-ink bg-ld-lemon shadow-[0.04em_0.04em_0_var(--ld-ink)]">
              <Mascot
                size="xl"
                mood="smug"
                decorative
                className="size-full rounded-full border-0 bg-transparent shadow-none after:hidden"
              />
            </span>{' '}
            <span className="ld-underline-swipe">{s.lineB}</span>{' '}
            <span className="block sm:inline">{s.lineC}</span>{' '}
            <span className="block text-ld-muted sm:inline">{s.lineD}</span>
          </p>
          <p className="mt-6 font-hand text-base font-bold text-ld-muted sm:text-lg">
            {s.note}
          </p>
        </Reveal>
      </div>
    </section>
  )
}

function ToolCardHead({
  title,
  body,
  tag,
}: {
  title: string
  body: string
  tag: string
}) {
  return (
    <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="max-w-xl min-w-0">
        <h3 className="text-xl leading-tight font-semibold tracking-[-0.03em] sm:text-2xl">
          {title}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-ld-muted sm:text-[15px]">{body}</p>
      </div>
      <span className="inline-flex shrink-0 items-center self-start rounded-full border border-ld-line bg-white px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
        {tag}
      </span>
    </div>
  )
}

export function ToolsSection() {
  const t = copy.landing.tools
  const m = t.mocks
  const sharma = builtInPersona('sharma-ji-ka-beta')
  const jugaadu = builtInPersona('jugaadu-senior')
  const dadi = builtInPersona('dadi')
  const filmy = builtInPersona('filmy-bhai')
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
            <article
              data-slot="landing-tool-card"
              data-tool="doubt"
              className="ld-card flex h-full min-w-0 flex-col gap-5 p-5 sm:p-7"
            >
              <ToolCardHead
                title={t.cards.doubt.title}
                body={t.cards.doubt.body}
                tag={t.tags.doubt}
              />
              <div className="mt-auto rounded-[22px] border border-ld-line bg-white p-3.5 sm:p-4">
                <div className="flex justify-end">
                  <p className="ld-sticky max-w-[86%] px-2.5 py-1.5 text-xs leading-snug font-semibold sm:text-[13px]">
                    {m.doubt.user}
                  </p>
                </div>
                <div className="mt-3 flex min-w-0 items-start gap-2.5 rounded-2xl bg-ld-card/70 p-3">
                  <Mascot
                    size="sm"
                    mood="default"
                    decorative
                    className="mt-0.5 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs leading-relaxed font-medium sm:text-[13px]">
                      {m.doubt.answer}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 rounded-md border-2 border-ld-ink bg-ld-lemon px-2 py-0.5 font-mono text-[11px] font-bold shadow-[2px_2px_0_var(--ld-ink)]">
                      <span className="font-hand text-[10px] font-bold">
                        {t.tags.formulaTag}
                      </span>
                      {m.doubt.hook}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="ld-stamp bg-ld-mint">{m.doubt.chips[0]}</span>
                  <span className="ld-stamp bg-ld-sky">{m.doubt.chips[1]}</span>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={0.05}>
            <article
              data-slot="landing-tool-card"
              data-tool="quiz"
              className="ld-card flex h-full min-w-0 flex-col gap-5 p-5 sm:p-7"
            >
              <ToolCardHead
                title={t.cards.quiz.title}
                body={t.cards.quiz.body}
                tag={t.tags.quiz}
              />
              <div className="mt-auto rounded-[22px] border border-ld-line bg-white p-3.5 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="inline-flex items-center gap-1.5 font-hand text-xs font-bold text-[#8b2032]">
                    <SparklesIcon aria-hidden="true" className="size-3.5" />
                    {m.quiz.meta}
                  </p>
                  <span className="rounded-full border border-[#2b8b5e]/30 bg-[#dff5e8] px-2.5 py-1 font-mono text-[11px] font-bold text-[#145737]">
                    {m.quiz.pct}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-1.5" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((dot) => (
                    <span
                      key={dot}
                      className={cn(
                        'h-2 flex-1 rounded-full',
                        dot < 5 ? 'bg-ld-blue' : 'bg-ld-ink/10',
                      )}
                    />
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3 rounded-2xl bg-ld-card p-3">
                  <span className="flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-lemon font-mono text-sm font-bold shadow-[2px_2px_0_var(--ld-ink)]">
                    5/5
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug font-semibold">
                      {t.tags.scoreLine}
                    </p>
                    <p className="mt-0.5 text-xs leading-snug text-ld-muted">
                      {m.quiz.note}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-center gap-0.5">
                    <PersonaAvatar persona={sharma} size="sm" interactive />
                    <span className="font-hand text-[9px] leading-none font-bold whitespace-nowrap text-ld-muted">
                      Sharma Ji
                    </span>
                  </div>
                </div>
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ld-ink">
                  {m.quiz.title}
                  <ArrowRightIcon aria-hidden="true" className="size-3.5" />
                </p>
              </div>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-5" delay={0.05}>
            <article
              data-slot="landing-tool-card"
              data-tool="game"
              className="ld-card flex h-full min-w-0 flex-col gap-5 p-5 sm:p-7"
            >
              <ToolCardHead
                title={t.cards.game.title}
                body={t.cards.game.body}
                tag={t.tags.game}
              />
              <div className="mt-auto overflow-hidden rounded-[22px] border-2 border-ld-ink/15 bg-[linear-gradient(135deg,#fff4c7_0%,#ffffff_55%,#dff3ff_100%)] p-3.5 sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-1 items-center gap-2">
                    <PersonaAvatar persona={jugaadu} size="sm" interactive className="shrink-0" />
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] leading-none font-semibold tracking-wide text-ld-muted uppercase">
                        Jugaadu Senior
                      </p>
                      <p className="mt-1 min-w-0 font-hand text-sm leading-tight font-bold wrap-break-word">
                        {m.game.title}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border-2 border-ld-ink bg-ld-pink px-2.5 py-1 font-mono text-[10px] font-bold">
                    {m.game.round}
                  </span>
                </div>
                <p className="mt-3 text-base leading-snug font-bold tracking-tight sm:text-lg">
                  {m.game.prompt}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <span className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border-2 border-[#1d7a50] bg-[#c9f1dc] px-3 text-sm font-bold text-[#114d33] shadow-[2px_2px_0_#1d7a50]">
                    <CheckIcon aria-hidden="true" className="size-4" />
                    {m.game.option}
                  </span>
                  <span className="ld-stamp self-center bg-white">{t.tags.streak}</span>
                </div>
                <p className="mt-3 rounded-xl border border-[#1d7a50]/25 bg-[#effaf4] px-3 py-2 text-xs leading-relaxed text-[#114d33] sm:text-[13px]">
                  {m.game.good}
                </p>
              </div>
            </article>
          </Reveal>

          <Reveal className="lg:col-span-7" delay={0.08}>
            <article
              data-slot="landing-tool-card"
              data-tool="revision"
              className="ld-card flex h-full min-w-0 flex-col gap-5 p-5 sm:p-7"
            >
              <ToolCardHead
                title={t.cards.revision.title}
                body={t.cards.revision.body}
                tag={t.tags.revision}
              />
              <div className="mt-auto grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="min-w-0 rounded-[20px] border border-ld-line bg-white p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 font-hand text-xs leading-tight font-bold text-ld-muted">
                      {m.revision.cheatTitle}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="font-hand text-[9px] font-bold text-ld-muted">
                        Dadi Maa
                      </span>
                      <PersonaAvatar persona={dadi} size="sm" interactive />
                    </span>
                  </div>
                  <ul className="mt-2.5 flex flex-col gap-1.5">
                    {m.revision.cheatLines.map((line) => (
                      <li
                        key={line}
                        className="flex items-start gap-1.5 rounded-md bg-ld-card/70 px-2 py-1 font-mono text-[11px] leading-snug font-semibold"
                      >
                        <span
                          aria-hidden="true"
                          className="mt-1 size-1.5 shrink-0 rounded-full bg-ld-blue"
                        />
                        <span className="min-w-0 wrap-break-word">{line}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2.5 font-hand text-[11px] font-bold text-ld-muted">
                    {t.tags.cheatsheetTag} · compact
                  </p>
                </div>
                <div className="min-w-0 rounded-[20px] border-2 border-ld-ink bg-[linear-gradient(135deg,#dff3ff_0%,#fffdf5_55%,#ffeeb0_100%)] p-3.5 shadow-[3px_3px_0_var(--ld-ink)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="min-w-0 font-hand text-xs leading-tight font-bold text-ld-muted">
                      {m.revision.visualTitle}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <span className="font-hand text-[9px] font-bold text-ld-muted">
                        Filmy
                      </span>
                      <PersonaAvatar persona={filmy} size="sm" interactive />
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {m.revision.visualLines.map((line, index) => (
                      <span
                        key={line}
                        className={cn(
                          'rounded-lg border border-ld-ink/15 px-2 py-1 font-mono text-[11px] font-bold',
                          index === 0 && 'bg-ld-sky/70',
                          index === 1 && 'bg-ld-pink/70',
                          index === 2 && 'bg-ld-mint/80',
                        )}
                      >
                        {line}
                      </span>
                    ))}
                  </div>
                  <p className="mt-2.5 rounded-lg border border-dashed border-ld-ink/30 bg-white/80 px-2 py-1.5 text-[11px] leading-snug font-medium">
                    {copy.landing.demo.visual.trap}
                  </p>
                  <p className="mt-2 font-hand text-[11px] font-bold text-ld-muted">
                    {t.tags.visualTag} · 16:9
                  </p>
                </div>
              </div>
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function TeachersSection() {
  const t = copy.landing.teachers
  const roles = t.roles as Record<string, string>
  return (
    <section id="teachers" aria-labelledby="landing-teachers-title" className="ld-section">
      <div className="ld-wrap ld-wrap-wide">
        <Reveal>
          <div className="ld-sky-dusk relative overflow-hidden rounded-[32px] border-2 border-ld-ink/15 sm:rounded-[40px]">
            <LandingDuskScene className="pointer-events-none absolute inset-0 h-full w-full" />
            <div className="relative px-2.5 py-6 sm:px-7 sm:py-10 md:px-12 md:py-14">
              <div className="mx-auto max-w-5xl rounded-[26px] border-2 border-ld-ink bg-[#fffdf8] p-5 shadow-[7px_7px_0_rgba(23,22,28,0.82)] sm:p-8 md:p-10">
                <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                  <div className="max-w-2xl min-w-0">
                    <span className="ld-kicker">{t.eyebrow}</span>
                    <h2 id="landing-teachers-title" className="ld-h2 mt-4">
                      {t.title}
                    </h2>
                  </div>
                  <p className="ld-body max-w-sm text-sm sm:text-base md:pb-1">
                    {t.description}
                  </p>
                </div>

                <div className="mt-7 grid min-w-0 gap-1 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-2">
                  {BUILT_IN_PERSONAS.map((persona) => (
                    <div
                      key={persona.id}
                      data-slot="landing-teacher"
                      className="flex min-w-0 items-start gap-3 rounded-2xl border border-transparent p-2.5 transition-colors duration-150 hover:border-ld-line hover:bg-ld-card/70 sm:gap-3.5"
                    >
                      <PersonaAvatar
                        persona={persona}
                        size="lg"
                        interactive
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                          <h3 className="font-sans text-base leading-tight font-bold tracking-[-0.025em] sm:text-lg">
                            {persona.name}
                          </h3>
                          <span aria-hidden="true" className="text-sm">
                            {persona.emoji}
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-ld-muted">
                          {roles[persona.id] ?? persona.tagline}
                        </p>
                        <div
                          role="img"
                          aria-label={`${t.roastLabel} ${persona.sarcasm}/5`}
                          className="mt-2 flex items-center gap-1.5"
                        >
                          <span className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
                            {t.roastLabel}
                          </span>
                          <span aria-hidden="true" className="flex gap-1">
                            {[0, 1, 2, 3, 4].map((dot) => (
                              <span
                                key={dot}
                                className={cn(
                                  'h-1.5 w-4 rounded-full',
                                  dot < persona.sarcasm
                                    ? 'bg-ld-ink'
                                    : 'bg-ld-ink/12',
                                )}
                              />
                            ))}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex min-w-0 flex-col gap-3 rounded-2xl bg-ld-card p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                  <div className="min-w-0">
                    <p className="text-base leading-snug font-semibold tracking-[-0.02em]">
                      {t.customTitle}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-ld-muted">
                      {t.customBody}
                    </p>
                  </div>
                  <Link
                    to="/characters"
                    className="ld-btn ld-btn-primary min-h-11 w-full shrink-0 px-5 text-sm sm:w-auto"
                  >
                    {t.customCta}
                    <ArrowUpRightIcon aria-hidden="true" className="size-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function AudienceSection() {
  const a = copy.landing.audience
  return (
    <section aria-labelledby="landing-audience-title" className="ld-section">
      <div className="ld-wrap">
        <Reveal>
          <div className="relative overflow-hidden rounded-[32px] border-2 border-ld-ink bg-ld-lemon px-5 py-8 shadow-[6px_6px_0_var(--ld-ink)] sm:px-9 sm:py-10">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 -right-14 size-40 rounded-full border-2 border-ld-ink/10 bg-white/30"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-12 -left-12 size-32 rounded-full border-2 border-ld-ink/10 bg-ld-pink/35"
            />
            <PixelSparkle tone="pink" className="ld-float absolute top-5 right-6 hidden size-5 sm:block" />
            <PixelFlower tone="sky" center="white" className="ld-float ld-float-slow absolute right-16 bottom-6 hidden size-7 md:block" />
            <div className="relative flex min-w-0 flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl min-w-0">
                <span className="ld-kicker bg-white/70">{a.eyebrow}</span>
                <h2 id="landing-audience-title" className="ld-h2 mt-4">
                  {a.title}
                </h2>
              </div>
              <p className="ld-body max-w-lg text-ld-ink/75 lg:pb-1">
                {a.description}
              </p>
            </div>
            <ul className="relative mt-6 flex min-w-0 flex-wrap gap-2">
              {a.items.map((item) => (
                <li
                  key={item}
                  className="inline-flex min-h-9 items-center rounded-full border-2 border-ld-ink bg-white px-3.5 py-1.5 text-[13px] font-semibold tracking-[-0.01em] shadow-[2px_2px_0_var(--ld-ink)] sm:text-sm"
                >
                  {item}
                </li>
              ))}
            </ul>
            <p className="relative mt-4 pr-12 font-hand text-sm font-bold text-ld-ink/75">
              {a.note}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

function ModeText({ title, body }: { title: string; body: string }) {
  return (
    <div className="mt-5 min-w-0 px-1">
      <h3 className="text-xl leading-tight font-semibold tracking-[-0.03em] sm:text-2xl">
        {title}
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-ld-muted sm:text-[15px]">{body}</p>
    </div>
  )
}

export function ModesSection() {
  const m = copy.landing.modes
  return (
    <section aria-labelledby="landing-modes-title" className="ld-section">
      <div className="ld-wrap">
        <Reveal>
          <SectionHead
            kicker={m.eyebrow}
            title={m.title}
            description={m.description}
            id="landing-modes-title"
          />
        </Reveal>

        <div className="mt-10 grid min-w-0 gap-6 md:grid-cols-3 md:gap-5">
          <Reveal>
            <article data-slot="landing-mode-card" data-mode="type" className="min-w-0">
              <div className="ld-sky-day relative h-[250px] overflow-hidden rounded-[26px] border-2 border-ld-ink sm:h-[280px]">
                <LandingDayScene className="pointer-events-none absolute inset-0 h-full w-full" />
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center gap-2">
                    <Mascot size="sm" mood="default" decorative />
                    <div className="min-w-0">
                      <p className="font-hand text-xs leading-none font-bold">NiNi</p>
                      <p className="mt-0.5 font-mono text-[9px] tracking-wide text-ld-muted uppercase">
                        {m.typeMock.label}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="ml-auto size-2 rounded-full bg-[#37b56a]"
                    />
                  </div>
                  <p className="mt-2.5 rounded-xl border border-ld-line bg-ld-card/70 px-2.5 py-2 text-xs font-semibold">
                    {m.typeMock.user}
                  </p>
                  <div className="mt-2 flex items-center gap-1.5 rounded-full border border-ld-line bg-white px-2.5 py-2 text-[10px] text-ld-muted">
                    <MessageSquareIcon aria-hidden="true" className="size-3.5 shrink-0" />
                    <span className="truncate">{m.typeMock.hint}</span>
                  </div>
                </div>
              </div>
              <ModeText title={m.cards[0].title} body={m.cards[0].body} />
            </article>
          </Reveal>

          <Reveal delay={0.06}>
            <article data-slot="landing-mode-card" data-mode="photo" className="min-w-0">
              <div className="relative h-[250px] overflow-hidden rounded-[26px] border-2 border-ld-ink bg-[linear-gradient(180deg,#ffe27a_0%,#fff3bd_55%,#ffd2ae_100%)] sm:h-[280px]">
                <span
                  aria-hidden="true"
                  className="absolute top-5 right-6 size-14 rounded-full border-2 border-ld-ink bg-[#ffb3ca] shadow-[3px_3px_0_var(--ld-ink)]"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-9 left-6 h-3 w-16 rounded-full bg-white/80"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-14 left-10 h-2 w-10 rounded-full bg-white/60"
                />
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-hand text-xs font-bold">
                      <CameraIcon aria-hidden="true" className="size-3.5" />
                      {m.photoMock.label}
                    </span>
                    <span className="rounded-full bg-ld-mint px-2 py-0.5 font-hand text-[10px] font-bold">
                      {m.photoMock.badge}
                    </span>
                  </div>
                  <div className="mt-2.5 rounded-xl border-2 border-dashed border-ld-ink/25 bg-ld-card/70 p-2.5">
                    <p className="font-mono text-[11px] font-bold sm:text-xs">
                      {m.photoMock.lines[0]}
                    </p>
                    <p className="mt-1 text-[10px] leading-snug text-ld-muted sm:text-[11px]">
                      {m.photoMock.lines[1]}
                    </p>
                  </div>
                  <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border-2 border-ld-ink bg-ld-lemon px-2 py-1 font-mono text-xs font-bold shadow-[2px_2px_0_var(--ld-ink)]">
                    <CheckIcon aria-hidden="true" className="size-3.5" />
                    {m.photoMock.solved}
                  </p>
                </div>
              </div>
              <ModeText title={m.cards[1].title} body={m.cards[1].body} />
            </article>
          </Reveal>

          <Reveal delay={0.12}>
            <article data-slot="landing-mode-card" data-mode="stash" className="min-w-0">
              <div className="relative h-[250px] overflow-hidden rounded-[26px] border-2 border-ld-ink bg-[linear-gradient(180deg,#ffb3ca_0%,#ffd9e6_55%,#d9ccff_100%)] sm:h-[280px]">
                <span
                  aria-hidden="true"
                  className="absolute top-6 left-7 text-2xl"
                >
                  📁
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-10 right-8 text-lg opacity-80"
                >
                  📄
                </span>
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-hand text-xs font-bold">
                      <FolderIcon aria-hidden="true" className="size-3.5" />
                      {m.stashMock.label}
                    </span>
                    <span className="rounded-full border border-ld-line bg-ld-card px-2 py-0.5 font-mono text-[9px] font-semibold text-ld-muted uppercase">
                      {m.stashMock.folders.length} folders
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-1">
                    {m.stashMock.folders.map((folder, index) => (
                      <span
                        key={folder}
                        className="inline-flex items-center gap-1 rounded-md border border-ld-line bg-ld-card/70 px-2 py-1 text-[10px] font-semibold"
                      >
                        {index > 0 ? (
                          <span aria-hidden="true" className="text-ld-muted">
                            /
                          </span>
                        ) : null}
                        {folder}
                      </span>
                    ))}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-ld-line bg-ld-card/60 px-2.5 py-2">
                    <FileTextIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ld-blue"
                    />
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-semibold">
                      {m.stashMock.file}
                    </span>
                    <span className="rounded-full bg-ld-mint px-2 py-0.5 font-hand text-[10px] font-bold">
                      ready
                    </span>
                  </div>
                </div>
              </div>
              <ModeText title={m.cards[2].title} body={m.cards[2].body} />
            </article>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function PrivacySection() {
  const p = copy.landing.privacy
  const statTones = ['bg-ld-lemon', 'bg-ld-mint', 'bg-ld-sky'] as const
  return (
    <section aria-labelledby="landing-privacy-title" className="ld-section">
      <div className="ld-wrap">
        <Reveal className="relative mx-auto flex max-w-4xl flex-col items-center text-center">
          <PixelSparkle tone="pink" className="ld-float absolute top-2 -left-8 hidden size-5 md:block" />
          <PixelFlower tone="sky" center="lemon" className="ld-float ld-float-slow absolute -right-8 bottom-4 hidden size-7 lg:block" />
          <span className="ld-kicker">{p.eyebrow}</span>
          <h2
            id="landing-privacy-title"
            className="mt-5 text-[clamp(42px,6.8vw,92px)] leading-[0.95] font-semibold tracking-[-0.06em]"
          >
            {p.titleBefore}{' '}
            <span className="ld-underline-swipe">{p.titleHighlight}</span>
          </h2>
          <p className="ld-body mt-6">{p.description}</p>
        </Reveal>

        <Reveal className="mt-10">
          <div className="grid min-w-0 gap-4 sm:grid-cols-3">
            {p.stats.map((stat, index) => (
              <div
                key={stat.label}
                data-slot="landing-stat"
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center rounded-[28px] border border-ld-line px-5 py-7 text-center',
                  statTones[index % statTones.length],
                )}
              >
                <p className="font-sans text-[clamp(40px,5vw,64px)] leading-none font-semibold tracking-[-0.055em]">
                  {stat.value}
                </p>
                <p className="mt-3 text-sm leading-snug font-medium text-ld-ink/75">
                  {stat.label}
                </p>
              </div>
            ))}
          </div>
        </Reveal>

        <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[1.15fr_0.85fr]">
          <Reveal>
            <div className="ld-card h-full min-w-0 p-5 sm:p-7">
              <div className="flex items-center gap-2.5">
                <ShieldCheckIcon aria-hidden="true" className="size-5 shrink-0 text-ld-blue" />
                <p className="font-hand text-lg leading-tight font-bold">
                  {p.panelTitle}
                </p>
              </div>
              <ul className="mt-4 grid min-w-0 gap-3 sm:grid-cols-2">
                {p.points.map((point) => (
                  <li
                    key={point}
                    className="flex min-w-0 items-start gap-2 rounded-2xl border border-ld-line bg-white/60 px-3 py-2.5 text-sm leading-snug font-medium"
                  >
                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-mint"
                    >
                      <CheckIcon className="size-3" strokeWidth={3} />
                    </span>
                    <span className="min-w-0 wrap-break-word">{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="h-full min-w-0 rounded-[30px] border-2 border-ld-ink bg-white p-5 shadow-[5px_5px_0_var(--ld-ink)] sm:p-7">
              <div className="flex items-center gap-2.5">
                <Mascot size="default" mood="smug" interactive className="shrink-0" />
                <p className="min-w-0 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
                  Local-first
                </p>
                <span className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-ld-line bg-ld-card px-2.5 py-1 font-hand text-[11px] font-bold">
                  <span
                    aria-hidden="true"
                    className="size-2 rounded-full bg-[#37b56a]"
                  />
                  Data & privacy
                </span>
              </div>
              <div className="mt-4 flex flex-col gap-2">
                {p.panelRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-3 rounded-xl border border-ld-line bg-ld-card/60 px-3 py-2.5"
                  >
                    <span className="min-w-0 text-sm leading-snug font-semibold">
                      {row.label}
                    </span>
                    <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-hand text-[11px] font-bold text-ld-muted">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-4 rounded-xl border border-dashed border-ld-line bg-ld-card/40 px-3 py-2.5 text-xs leading-relaxed text-ld-muted">
                {p.honest}
              </p>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function StepsSection() {
  const s = copy.landing.steps
  const kota = builtInPersona('kota-bhaiya')
  return (
    <section id="kaise" aria-labelledby="landing-steps-title" className="ld-section">
      <div className="ld-wrap">
        <Reveal>
          <div className="relative overflow-hidden rounded-[36px] border border-ld-line bg-ld-card px-4 py-9 sm:px-9 sm:py-11">
            <PixelSparkle tone="sky" className="ld-float absolute top-7 right-8 hidden size-5 md:block" />
            <PixelFlower tone="pink" center="lemon" className="ld-float ld-float-slow absolute right-20 bottom-8 hidden size-7 lg:block" />
            <SectionHead
              kicker={s.eyebrow}
              title={s.title}
              description={s.description}
              id="landing-steps-title"
            />
            <div className="mt-8 grid min-w-0 gap-4 md:grid-cols-3">
              {s.items.map((item, index) => (
                <div
                  key={item.title}
                  data-slot="landing-step"
                  className="relative flex min-w-0 flex-col gap-3 rounded-[24px] border border-ld-line bg-white p-5 sm:p-6"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-lemon font-mono text-base font-bold shadow-[2px_2px_0_var(--ld-ink)]">
                      {index + 1}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden h-[2px] flex-1 bg-[repeating-linear-gradient(90deg,var(--ld-line)_0_6px,transparent_6px_12px)] md:block"
                    />
                  </div>
                  <h3 className="text-lg leading-tight font-semibold tracking-[-0.03em] sm:text-xl">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ld-muted sm:text-[15px]">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
            <div
              data-slot="landing-step-tip"
              className="mt-5 flex min-w-0 flex-col gap-3 rounded-[24px] border-2 border-ld-ink bg-[#fffdf8] p-4 shadow-[4px_4px_0_var(--ld-ink)] sm:flex-row sm:items-center sm:p-5"
            >
              <PersonaAvatar persona={kota} size="lg" interactive className="shrink-0 -rotate-3" />
              <div className="min-w-0 flex-1">
                <p className="font-hand text-xs font-bold text-ld-muted">
                  {s.tipLabel}
                </p>
                <p className="mt-0.5 text-sm leading-snug font-semibold tracking-[-0.015em] sm:text-base">
                  “{s.tip}”
                </p>
              </div>
              <span className="shrink-0 self-start rounded-full border border-ld-line bg-white px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase sm:self-center">
                {s.tipBy}
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  )
}

export function FaqSection() {
  const f = copy.landing.faq
  return (
    <section id="faq" aria-labelledby="landing-faq-title" className="ld-section">
      <div className="ld-wrap">
        <div className="grid min-w-0 gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <Reveal>
            <div className="min-w-0 lg:sticky lg:top-28">
              <span className="ld-kicker">{f.eyebrow}</span>
              <h2 id="landing-faq-title" className="ld-h2 mt-5">
                {f.title}
              </h2>
              <p className="ld-body mt-4 text-base">{f.outro}</p>
              <div className="mt-6 flex max-w-sm items-center gap-3 rounded-[22px] border-2 border-ld-ink bg-ld-lemon p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                <Mascot size="default" mood="curious" interactive className="shrink-0" />
                <p className="min-w-0 font-hand text-sm leading-snug font-bold">
                  {f.sticky}
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="flex min-w-0 flex-col gap-2.5">
              {f.items.map((item, index) => (
                <details
                  key={item.q}
                  data-slot="landing-faq-item"
                  className="ld-faq group rounded-2xl border border-ld-line bg-white px-4 open:bg-ld-card/65 sm:px-5"
                  open={index === 0}
                >
                  <summary className="flex min-h-14 items-center justify-between gap-3 py-3.5 text-left text-[15px] leading-snug font-semibold tracking-[-0.015em] sm:text-base">
                    <span className="min-w-0">{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="ld-faq-plus flex size-7 shrink-0 items-center justify-center rounded-full border border-ld-ink/20 bg-white transition-transform duration-200"
                    >
                      <PlusIcon className="size-4" />
                    </span>
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-ld-muted sm:pr-8">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}

export function FinalCtaSection({
  startTo,
  startLabel,
}: {
  startTo: string
  startLabel: string
}) {
  const f = copy.landing.final
  return (
    <section aria-labelledby="landing-final-title" className="mt-20 sm:mt-28">
      <div className="ld-sky-dusk relative overflow-hidden">
        <LandingDuskScene className="pointer-events-none absolute inset-0 h-full w-full" />
        <PixelSparkle tone="lemon" className="ld-float absolute top-14 left-[8%] hidden size-5 md:block" />
        <PixelFlower tone="pink" center="lemon" className="ld-float ld-float-slow absolute right-[7%] bottom-24 hidden size-8 lg:block" />
        <div className="ld-wrap relative py-16 text-center sm:py-24 md:py-28">
          <Reveal>
            <span className="inline-flex min-h-8 items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1.5 font-hand text-sm font-bold text-white backdrop-blur-sm">
              <SparklesIcon aria-hidden="true" className="size-3.5" />
              {f.eyebrow}
            </span>
            <h2
              id="landing-final-title"
              className="mx-auto mt-5 max-w-4xl text-[clamp(42px,6.8vw,96px)] leading-[0.94] font-semibold tracking-[-0.06em] text-white"
            >
              {f.title}
            </h2>
            <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              {f.body}
            </p>
            <div className="mx-auto mt-8 flex w-full max-w-md flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
              <Link to={startTo} className="ld-btn ld-btn-lemon w-full sm:w-auto">
                {startLabel}
                <ArrowRightIcon aria-hidden="true" className="size-4" />
              </Link>
              <Link to="/chat" className="ld-btn ld-btn-white w-full sm:w-auto">
                {f.open}
              </Link>
            </div>
            <p className="mt-4 font-mono text-xs font-medium tracking-wide text-white/80">
              {f.note}
            </p>
            <div className="mt-9 flex flex-col items-center gap-3">
              <p className="font-hand text-sm font-bold text-white/90">
                {f.rosterLabel}
              </p>
              <ul className="flex max-w-3xl flex-wrap items-center justify-center gap-2">
                {BUILT_IN_PERSONAS.map((persona) => (
                  <li
                    key={persona.id}
                    data-slot="landing-roster-item"
                    className="flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1 pr-3.5 pl-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors duration-150 hover:bg-white/25 sm:text-sm"
                  >
                    <PersonaAvatar persona={persona} size="default" interactive />
                    <span className="min-w-0 whitespace-nowrap">{persona.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
