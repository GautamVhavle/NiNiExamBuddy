// Main landing sections below the hero: statement, tools bento, teachers on a
// dusk stage, audience, study modes, local-first, steps and FAQ. Everything is
// original NiNi copy and art; Dusk's editorial rhythm (big type, soft cards,
// staged scenes) is only used as layout inspiration.
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  CameraIcon,
  CheckIcon,
  FileTextIcon,
  FolderIcon,
  MessageSquareIcon,
  MicIcon,
  PlusIcon,
  ShieldCheckIcon,
  SparklesIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Mascot } from '@/components/brand/Mascot'
import { DuskMoon, LandingDayScene, LandingDuskScene } from './LandingScenes'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { personaSampleSrc } from '@shared/voices'
import type { PersonaConfig } from '@shared/types'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { VoiceSampleButton } from './VoiceSampleButton'
import { PixelFlower, PixelSparkle, SquiggleDoodle } from './LandingBits'

const PERSONA_BY_ID = new Map(BUILT_IN_PERSONAS.map((persona) => [persona.id, persona]))

function builtInPersona(id: string): PersonaConfig {
  const persona = PERSONA_BY_ID.get(id)
  if (!persona) throw new Error(`Unknown built-in persona: ${id}`)
  return persona
}

export function Reveal({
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

export function SectionHead({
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
  const { reduced } = useMotionPrefs()
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: reduced ? 0 : 0.085, delayChildren: reduced ? 0 : 0.04 } },
  }
  const item = {
    hidden: { opacity: 0, y: 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: reduced ? 0 : 0.42, ease: [0.22, 1, 0.36, 1] as const },
    },
  }
  return (
    <section aria-labelledby="landing-statement-title" className="ld-section">
      <div className="ld-wrap relative">
        <PixelSparkle tone="pink" className="ld-float absolute top-1 left-2 hidden size-5 lg:block" />
        <PixelFlower tone="sky" center="lemon" className="ld-float ld-float-slow absolute right-2 bottom-0 hidden size-7 lg:block" />
        <SquiggleDoodle tone="var(--ld-lemon)" className="absolute top-4 right-14 hidden h-3 w-20 rotate-6 lg:block" />
        <Reveal className="mx-auto flex max-w-5xl flex-col items-center text-center">
          <span className="ld-kicker">{s.eyebrow}</span>
          <motion.h2
            id="landing-statement-title"
            variants={reduced ? undefined : container}
            initial={reduced ? false : 'hidden'}
            whileInView={reduced ? undefined : 'show'}
            viewport={{ once: true, margin: '0px 0px -12% 0px' }}
            className="mt-7 text-[clamp(34px,5.3vw,72px)] leading-[1.02] font-semibold tracking-[-0.055em] text-ld-ink"
          >
            <motion.span variants={reduced ? undefined : item} className="inline-block">
              {s.lineA}
            </motion.span>{' '}
            <motion.span
              variants={reduced ? undefined : item}
              className="mx-1 inline-flex h-[0.86em] w-[0.86em] shrink-0 align-[-0.12em] items-center justify-center rounded-full border-[0.05em] border-ld-ink bg-ld-lemon shadow-[0.04em_0.04em_0_var(--ld-ink)]"
            >
              <Mascot
                size="xl"
                mood="smug"
                decorative
                className="size-full rounded-full border-0 bg-transparent shadow-none after:hidden"
              />
            </motion.span>{' '}
            <motion.span
              variants={reduced ? undefined : item}
              className="ld-underline-swipe inline-block"
            >
              {s.lineB}
            </motion.span>{' '}
            <motion.span variants={reduced ? undefined : item} className="inline-block">
              {s.lineC}
            </motion.span>{' '}
            <motion.span
              variants={reduced ? undefined : item}
              className="inline-block text-ld-muted"
            >
              {s.lineD}
            </motion.span>
          </motion.h2>
          <p className="mt-6 font-hand text-base font-bold text-ld-muted sm:text-lg">
            {s.note}
          </p>
        </Reveal>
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
                <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] md:items-center md:gap-8">
                  <div className="max-w-2xl min-w-0">
                    <span className="ld-kicker">{t.eyebrow}</span>
                    <h2 id="landing-teachers-title" className="ld-h2 mt-4">
                      {t.title}
                    </h2>
                  </div>
                  <p className="ld-body max-w-sm text-sm sm:text-base">
                    {t.description}
                  </p>
                </div>

                <div className="mt-7 grid min-w-0 gap-1 sm:grid-cols-2 sm:gap-x-4 sm:gap-y-2">
                  {BUILT_IN_PERSONAS.map((persona) => (
                    <div
                      key={persona.id}
                      data-slot="landing-teacher"
                      className="group/teacher flex min-w-0 items-start gap-3 rounded-2xl border border-transparent p-2.5 transition-[transform,background-color,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ld-line hover:bg-ld-card/70 hover:shadow-[0_12px_24px_-22px_rgba(16,34,82,0.45)] sm:gap-3.5"
                    >
                      <PersonaAvatar
                        persona={persona}
                        size="lg"
                        interactive
                        className="mt-0.5 shrink-0 transition-transform duration-200 group-hover/teacher:-rotate-3"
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
                        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1.5">
                          <div
                            role="img"
                            aria-label={`${t.roastLabel} ${persona.sarcasm}/5`}
                            className="flex items-center gap-1.5"
                          >
                            <span className="font-mono text-[10px] font-semibold tracking-wide text-ld-muted uppercase">
                              {t.roastLabel}
                            </span>
                            <span aria-hidden="true" className="flex gap-1">
                              {[0, 1, 2, 3, 4].map((dot) => (
                                <span
                                  key={dot}
                                  className={cn(
                                    'h-1.5 w-4 rounded-full transition-transform duration-200 group-hover/teacher:scale-y-125',
                                    dot < persona.sarcasm
                                      ? 'bg-ld-ink'
                                      : 'bg-ld-ink/12',
                                  )}
                                />
                              ))}
                            </span>
                          </div>
                          <VoiceSampleButton
                            playKey={`landing-teacher:${persona.id}`}
                            src={personaSampleSrc(persona)}
                            name={persona.name}
                            label={copy.voice.preview}
                            stopLabel={copy.voice.stop}
                            variant="landing"
                            showBars
                            className="ml-auto"
                          />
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
            <div className="relative grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:items-center lg:gap-8">
              <div className="max-w-2xl min-w-0">
                <span className="ld-kicker bg-white/70">{a.eyebrow}</span>
                <h2 id="landing-audience-title" className="ld-h2 mt-4">
                  {a.title}
                </h2>
              </div>
              <p className="ld-body max-w-lg text-ld-ink/75">
                {a.description}
              </p>
            </div>
            <ul className="relative mt-6 flex min-w-0 flex-wrap gap-2">
              {a.items.map((item) => (
                <li
                  key={item}
                  className="inline-flex min-h-9 cursor-default items-center rounded-full border-2 border-ld-ink bg-white px-3.5 py-1.5 text-[13px] font-semibold tracking-[-0.01em] shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color,box-shadow] duration-150 hover:-translate-y-0.5 hover:-rotate-1 hover:bg-ld-lemon/40 hover:shadow-[3px_3px_0_var(--ld-ink)] sm:text-sm"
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

        <div className="mt-10 grid min-w-0 gap-6 md:grid-cols-2 md:gap-5 xl:grid-cols-4">
          <Reveal>
            <article data-slot="landing-mode-card" data-mode="type" className="group/mode min-w-0">
              <div className="ld-sky-day relative h-[250px] overflow-clip rounded-[26px] border-2 border-ld-ink transition-[transform,box-shadow] duration-300 group-hover/mode:-translate-y-1 group-hover/mode:shadow-[0_22px_40px_-28px_rgba(16,34,82,0.5)] sm:h-[280px]">
                <LandingDayScene className="pointer-events-none absolute inset-0 h-full w-full" />
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center gap-2">
                    <Mascot size="sm" mood="default" decorative />
                    <div className="min-w-0">
                      <p className="font-hand text-xs leading-none font-bold">
                        {m.typeMock.persona}
                      </p>
                      <p className="mt-0.5 font-mono text-[9px] tracking-wide text-ld-muted uppercase">
                        {m.typeMock.label}
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="ml-auto size-2 rounded-full bg-[#37b56a]"
                    />
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-ld-line bg-ld-card/70 px-2.5 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold">{m.typeMock.user}</p>
                      <p className="mt-1 flex items-start gap-1 text-[10px] text-ld-muted">
                        <MessageSquareIcon aria-hidden="true" className="mt-0.5 size-3 shrink-0" />
                        <span className="min-w-0">{m.typeMock.hint}</span>
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className="flex size-7 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-blue text-white shadow-[1.5px_1.5px_0_var(--ld-ink)]"
                    >
                      <ArrowRightIcon className="size-3.5" />
                    </span>
                  </div>
                  <span className="mt-2 inline-flex max-w-full truncate rounded-full border border-ld-line bg-ld-card/70 px-2 py-0.5 font-mono text-[9px] font-semibold text-ld-ink/70">
                    {m.typeMock.tier}
                  </span>
                </div>
              </div>
              <ModeText title={m.cards[0].title} body={m.cards[0].body} />
            </article>
          </Reveal>

          <Reveal delay={0.06}>
            <article data-slot="landing-mode-card" data-mode="photo" className="group/mode min-w-0">
              <div className="relative h-[250px] overflow-clip rounded-[26px] border-2 border-ld-ink bg-[linear-gradient(150deg,#fff2b8_0%,#ffe27a_48%,#ffc7a4_100%)] transition-[transform,box-shadow] duration-300 group-hover/mode:-translate-y-1 group-hover/mode:shadow-[0_22px_40px_-28px_rgba(16,34,82,0.5)] sm:h-[280px]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-24 -right-16 size-56 rounded-full opacity-25"
                  style={{
                    background:
                      'repeating-conic-gradient(from 0deg, rgba(23,22,28,0.65) 0deg 7deg, transparent 7deg 19deg)',
                  }}
                />
                <span
                  aria-hidden="true"
                  className="absolute top-3 left-4 h-2.5 w-10 -rotate-6 rounded-full bg-white/70"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-7 left-8 h-2 w-6 -rotate-6 rounded-full bg-white/45"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-4 right-4 flex size-9 rotate-6 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-mint text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]"
                >
                  <CameraIcon className="size-4" />
                </span>
                <div
                  aria-hidden="true"
                  className="absolute top-4 left-1/2 w-[112px] -translate-x-1/2 -rotate-3 rounded-[10px] border-2 border-ld-ink bg-white p-1.5 pb-2 shadow-[3px_3px_0_var(--ld-ink)]"
                >
                  <span className="absolute -top-2 left-1/2 h-4 w-9 -translate-x-1/2 rotate-2 rounded-[2px] border border-ld-ink/25 bg-ld-sky/80" />
                  <span className="relative flex h-11 items-center justify-center overflow-hidden rounded-md border border-dashed border-ld-ink/35 bg-ld-card/70">
                    <CameraIcon className="size-5 text-ld-ink/55" />
                    <span className="ld-scan-line absolute inset-x-1 top-1/2 h-0.5 -translate-y-1/2 rounded-full bg-[#e0559b]" />
                  </span>
                  <span className="mx-auto mt-1.5 block h-1.5 w-12 rounded-full bg-ld-ink/20" />
                </div>
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold">
                      <CameraIcon aria-hidden="true" className="size-3.5 shrink-0" />
                      {m.photoMock.label}
                      <span className="truncate font-mono text-[9px] font-semibold text-ld-muted">
                        {m.photoMock.file}
                      </span>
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
            <article data-slot="landing-mode-card" data-mode="stash" className="group/mode min-w-0">
              <div className="relative h-[250px] overflow-clip rounded-[26px] border-2 border-ld-ink bg-[linear-gradient(180deg,#ffb3ca_0%,#ffd9e6_55%,#d9ccff_100%)] transition-[transform,box-shadow] duration-300 group-hover/mode:-translate-y-1 group-hover/mode:shadow-[0_22px_40px_-28px_rgba(16,34,82,0.5)] sm:h-[280px]">
                <span
                  aria-hidden="true"
                  className="absolute top-4 left-6 flex h-16 w-12 -rotate-6 flex-col justify-center gap-1 rounded-lg border-2 border-ld-ink/70 bg-white/85 px-2 shadow-[3px_3px_0_rgba(23,22,28,0.3)]"
                >
                  <span className="h-1.5 w-7 rounded-full bg-ld-ink/25" />
                  <span className="h-1.5 w-5 rounded-full bg-ld-ink/15" />
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-6 right-7 flex h-20 w-14 rotate-3 flex-col justify-center gap-1 rounded-lg border-2 border-ld-ink/70 bg-white/70 px-2 shadow-[3px_3px_0_rgba(23,22,28,0.22)]"
                >
                  <span className="h-1.5 w-8 rounded-full bg-ld-ink/25" />
                  <span className="h-1.5 w-6 rounded-full bg-ld-ink/15" />
                  <span className="h-1.5 w-7 rounded-full bg-ld-ink/10" />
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
                  <div className="mt-2.5 flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
                    {m.stashMock.folders.map((folder, index) => (
                      <span key={folder} className="inline-flex items-center gap-1.5">
                        {index > 0 ? (
                          <span
                            aria-hidden="true"
                            className="shrink-0 text-[10px] text-ld-muted"
                          >
                            ›
                          </span>
                        ) : null}
                        <span className="rounded-md border border-ld-line bg-ld-card/70 px-2 py-1 text-[10px] font-semibold whitespace-nowrap">
                          {folder}
                        </span>
                      </span>
                    ))}
                  </div>
                  <p className="mt-1.5 font-mono text-[9px] font-semibold tracking-wide text-ld-muted uppercase">
                    {m.stashMock.meta}
                  </p>
                  <div className="mt-2 flex items-center gap-2 rounded-xl border border-ld-line bg-ld-card/60 px-2.5 py-2">
                    <FileTextIcon
                      aria-hidden="true"
                      className="size-4 shrink-0 text-ld-blue"
                    />
                    <span className="min-w-0 flex-1 truncate font-mono text-[11px] font-semibold">
                      {m.stashMock.file}
                    </span>
                    <span className="rounded-full bg-ld-mint px-2 py-0.5 font-hand text-[10px] font-bold">
                      {m.stashMock.ready}
                    </span>
                  </div>
                </div>
              </div>
              <ModeText title={m.cards[2].title} body={m.cards[2].body} />
            </article>
          </Reveal>

          <Reveal delay={0.18}>
            <article data-slot="landing-mode-card" data-mode="voice" className="group/mode min-w-0">
              <div className="relative h-[250px] overflow-clip rounded-[26px] border-2 border-ld-ink bg-[linear-gradient(150deg,#b9f2d4_0%,#e6fff1_46%,#fffdf8_100%)] transition-[transform,box-shadow] duration-300 group-hover/mode:-translate-y-1 group-hover/mode:shadow-[0_22px_40px_-28px_rgba(16,34,82,0.5)] sm:h-[280px]">
                <span
                  aria-hidden="true"
                  className="ld-dotted pointer-events-none absolute inset-0 opacity-35"
                />
                <div
                  aria-hidden="true"
                  className="absolute top-2 left-1/2 flex size-24 -translate-x-1/2 items-center justify-center"
                >
                  <span className="ld-sound-ripple absolute inset-0 rounded-full border-2 border-dashed border-ld-ink/20" />
                  <span className="absolute inset-3 rounded-full border-2 border-ld-ink/15 bg-white/45" />
                  <span className="relative flex size-11 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-blue text-white shadow-[3px_3px_0_var(--ld-ink)]">
                    <MicIcon className="size-5" />
                  </span>
                </div>
                <span
                  aria-hidden="true"
                  className="absolute top-10 left-3 flex h-7 items-end gap-[3px] rounded-full border-2 border-ld-ink bg-white/90 px-2 py-1.5 text-ld-blue shadow-[2px_2px_0_var(--ld-ink)]"
                >
                  {[0.45, 0.9, 0.65, 1].map((base, index) => (
                    <span
                      key={index}
                      className="ld-mini-wave-bar w-[2.5px] origin-center rounded-full bg-current"
                      style={{
                        height: `${Math.round(base * 16)}px`,
                        animationDelay: `${index * 110}ms`,
                      }}
                    />
                  ))}
                </span>
                <span
                  aria-hidden="true"
                  className="absolute top-6 right-3 flex h-7 rotate-6 items-center gap-1 rounded-full border-2 border-ld-ink bg-ld-lemon px-2 font-mono text-[9px] leading-none font-bold text-ld-ink uppercase shadow-[1.5px_1.5px_0_var(--ld-ink)]"
                >
                  <span className="size-1.5 rounded-full bg-ld-blue" />
                  {m.voiceMock.engine}
                </span>
                <div className="absolute inset-x-4 bottom-4 rounded-[20px] border-2 border-ld-ink bg-white p-3 shadow-[4px_4px_0_var(--ld-ink)]">
                  <div className="flex items-center gap-2">
                    <PersonaAvatar
                      persona={builtInPersona('nini')}
                      size="sm"
                      interactive
                      className="size-8 shrink-0"
                    />
                    <p className="min-w-0 font-hand text-xs leading-none font-bold">
                      {m.voiceMock.persona} · {m.voiceMock.label}
                    </p>
                    <span aria-hidden="true" className="ml-auto size-2 rounded-full bg-ld-blue" />
                  </div>
                  <div className="mt-2 rounded-xl border border-ld-line bg-ld-card/65 p-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-8 shrink-0 items-center gap-[3px] rounded-full bg-ld-blue px-2.5 text-white"
                      >
                        {[0.4, 0.7, 1, 0.85, 0.55, 0.35].map((base, index) => (
                          <span
                            key={index}
                            className="ld-mini-wave-bar w-[2.5px] origin-center rounded-full bg-current"
                            style={{
                              height: `${Math.round(base * 16)}px`,
                              animationDelay: `${index * 90}ms`,
                            }}
                          />
                        ))}
                        <span className="ml-1 flex size-4 items-center justify-center rounded-full bg-white/20">
                          <span aria-hidden="true" className="size-1.5 rounded-[2px] bg-current" />
                        </span>
                      </span>
                      <p className="min-w-0 flex-1 text-[11px] leading-snug font-semibold text-ld-ink">
                        {m.voiceMock.transcript}
                      </p>
                    </div>
                    <p className="mt-1.5 font-hand text-[10px] leading-snug font-bold text-ld-muted">
                      {m.voiceMock.hint}
                    </p>
                  </div>
                </div>
              </div>
              <ModeText title={m.cards[3].title} body={m.cards[3].body} />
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
    <section id="privacy" aria-labelledby="landing-privacy-title" className="ld-section">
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
                  'flex min-w-0 flex-col items-center justify-center rounded-[28px] border border-ld-line px-5 py-7 text-center transition-[transform,box-shadow] duration-200 hover:-translate-y-1 hover:rotate-[-0.4deg] hover:shadow-[0_16px_28px_-22px_rgba(16,34,82,0.5)]',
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
            <div className="ld-card flex h-full min-w-0 flex-col p-5 sm:p-7">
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
                    className="flex min-w-0 items-start gap-2 rounded-2xl border border-ld-line bg-white/60 px-3 py-2.5 text-sm leading-snug font-medium transition-colors duration-150 hover:border-ld-ink/20 hover:bg-white"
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
              <div className="mt-auto pt-5">
                <div
                  data-slot="landing-privacy-flow"
                  className="rounded-2xl border-2 border-dashed border-ld-ink/15 bg-white/60 p-3.5"
                >
                  <p className="font-hand text-sm leading-none font-bold">
                    {p.flow.title}
                  </p>
                  <div className="mt-2.5 flex min-w-0 flex-col gap-2 sm:flex-row sm:items-stretch">
                    <div className="min-w-0 flex-1 rounded-xl border-2 border-ld-ink bg-white p-2.5 shadow-[2px_2px_0_var(--ld-ink)]">
                      <p className="text-xs font-bold">{p.flow.browser}</p>
                      <ul className="mt-2 flex flex-wrap gap-1">
                        {p.flow.browserItems.map((item) => (
                          <li
                            key={item}
                            className="rounded-full border border-ld-line bg-ld-card/70 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-ld-muted"
                          >
                            {item}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <ArrowRightIcon
                      aria-hidden="true"
                      className="mx-auto hidden size-4 shrink-0 self-center text-ld-muted sm:block"
                    />
                    <div className="min-w-0 flex-1 rounded-xl border-2 border-ld-ink bg-ld-lemon/70 p-2.5 shadow-[2px_2px_0_var(--ld-ink)]">
                      <p className="text-xs font-bold">{p.flow.provider}</p>
                      <p className="mt-1 inline-flex items-center gap-1 font-mono text-[9px] font-semibold tracking-wide text-ld-ink/75 uppercase">
                        <SparklesIcon aria-hidden="true" className="size-3" />
                        {p.flow.request}
                      </p>
                      <p className="mt-1 text-[11px] leading-snug text-ld-ink/70">
                        {p.flow.note}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="h-full min-w-0 rounded-[30px] border-2 border-ld-ink bg-white p-5 shadow-[5px_5px_0_var(--ld-ink)] transition-transform duration-200 hover:-translate-y-0.5 sm:p-7">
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
                    className="flex items-center justify-between gap-3 rounded-xl border border-ld-line bg-ld-card/60 px-3 py-2.5 transition-[background-color,transform] duration-150 hover:-translate-x-0.5 hover:bg-white"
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
                  className="group/step relative flex min-w-0 flex-col gap-3 rounded-[24px] border border-ld-line bg-white p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-1 hover:border-ld-ink/25 hover:shadow-[0_16px_30px_-24px_rgba(16,34,82,0.45)] sm:p-6"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full border-2 border-ld-ink bg-ld-lemon font-mono text-base font-bold shadow-[2px_2px_0_var(--ld-ink)] transition-transform duration-200 group-hover/step:-rotate-6 group-hover/step:scale-110">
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
              className="mt-5 flex min-w-0 flex-col gap-3 rounded-[24px] border-2 border-ld-ink bg-[#fffdf8] p-4 shadow-[4px_4px_0_var(--ld-ink)] transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-[6px_6px_0_var(--ld-ink)] sm:flex-row sm:items-center sm:p-5"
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
  const { reduced } = useMotionPrefs()
  const [openIndexes, setOpenIndexes] = useState<Set<number>>(() => new Set([0]))

  const toggle = (index: number) => {
    setOpenIndexes((previous) => {
      const next = new Set(previous)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      return next
    })
    haptic('tap')
  }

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
              <div className="mt-6 flex max-w-sm items-center gap-3 rounded-[22px] border-2 border-ld-ink bg-ld-lemon p-3 shadow-[4px_4px_0_var(--ld-ink)] transition-transform duration-200 hover:-rotate-1 hover:scale-[1.015]">
                <Mascot size="default" mood="curious" interactive className="shrink-0" />
                <p className="min-w-0 font-hand text-sm leading-snug font-bold">
                  {f.sticky}
                </p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.05}>
            <div className="flex min-w-0 flex-col gap-2.5">
              {f.items.map((item, index) => {
                const isOpen = openIndexes.has(index)
                return (
                  <div
                    key={item.q}
                    data-slot="landing-faq-item"
                    data-open={isOpen ? 'true' : 'false'}
                    className={cn(
                      'ld-faq group rounded-2xl border bg-white px-4 transition-[transform,border-color,background-color,box-shadow] duration-200 sm:px-5',
                      isOpen
                        ? 'border-ld-ink/25 bg-ld-card/65 shadow-[0_16px_30px_-26px_rgba(16,34,82,0.45)]'
                        : 'border-ld-line hover:-translate-y-0.5 hover:border-ld-ink/20 hover:bg-ld-card/35',
                    )}
                  >
                    <button
                      type="button"
                      id={`landing-faq-trigger-${index}`}
                      aria-expanded={isOpen}
                      aria-controls={`landing-faq-panel-${index}`}
                      onClick={() => toggle(index)}
                      className="flex min-h-14 w-full items-center justify-between gap-3 py-3.5 text-left text-[15px] leading-snug font-semibold tracking-[-0.015em] sm:text-base"
                    >
                      <span className="min-w-0">{item.q}</span>
                      <span
                        aria-hidden="true"
                        className={cn(
                          'flex size-7 shrink-0 items-center justify-center rounded-full border transition-[transform,background-color,border-color] duration-200',
                          isOpen
                            ? 'rotate-45 border-ld-ink bg-ld-lemon'
                            : 'border-ld-ink/20 bg-white group-hover:border-ld-ink/45 group-hover:bg-ld-lemon/60',
                        )}
                      >
                        <PlusIcon className="size-4" />
                      </span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen ? (
                        <motion.div
                          key="answer"
                          id={`landing-faq-panel-${index}`}
                          role="region"
                          aria-labelledby={`landing-faq-trigger-${index}`}
                          initial={reduced ? false : { height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                          transition={{
                            duration: reduced ? 0 : 0.24,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                          className="overflow-hidden"
                        >
                          <p className="pb-4 text-sm leading-relaxed text-ld-muted sm:pr-8">
                            {item.a}
                          </p>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                )
              })}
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
    <section
      data-slot="landing-final"
      aria-labelledby="landing-final-title"
      className="mt-20 sm:mt-28"
    >
      <div className="ld-sky-dusk ld-final-sky relative overflow-hidden">
        <LandingDuskScene moon={false} className="pointer-events-none absolute inset-0 h-full w-full" />
        <DuskMoon className="ld-float ld-float-slow pointer-events-none absolute top-6 right-[6%] w-14 sm:top-10 sm:w-16 md:top-12 md:w-20 lg:right-[8%] lg:w-24" />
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
            <p className="ld-final-copy mt-4 font-mono text-xs font-medium tracking-wide text-white/85">
              {f.note}
            </p>
            <div className="mt-9 flex flex-col items-center gap-3">
              <p className="ld-final-copy font-hand text-sm font-bold text-white/90">
                {f.rosterLabel}
              </p>
              <ul className="flex max-w-3xl flex-wrap items-center justify-center gap-2">
                {BUILT_IN_PERSONAS.map((persona) => (
                  <li
                    key={persona.id}
                    data-slot="landing-roster-item"
                    className="flex min-h-11 items-center gap-2 rounded-full border border-white/25 bg-white/15 py-1 pr-3.5 pl-1.5 text-xs font-semibold text-white backdrop-blur-sm transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-white/25 sm:text-sm"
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
