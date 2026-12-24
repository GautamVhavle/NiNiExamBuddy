// Landing voice section: interactive "bol ke likho" mic pill demo and a
// character voice sampler playing the real bundled Hinglish clips.
import { useState } from 'react'
import { motion } from 'motion/react'
import {
  CheckIcon,
  MicIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
} from 'lucide-react'
import { cn } from 'cn'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { personaSampleSrc } from '@shared/voices'
import { copy } from '@/copy'
import { PersonaAvatar } from '@/features/personas/PersonaAvatar'
import { Spinner } from '@/components/ui/spinner'
import { useVoicePlayer } from '@/features/voice/player'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { AudioBars } from './VoiceSampleButton'
import { DemoMicPill } from './demo/DemoMicPill'
import { useSimulatedDictation } from './demo/use-simulated-dictation'
import { PixelFlower, PixelSparkle } from './LandingBits'
import { Reveal, SectionHead } from './LandingSections'

const EQ_BARS = [
  0.34, 0.55, 0.78, 0.46, 0.9, 0.62, 0.38, 0.72, 1, 0.56, 0.42, 0.82, 0.66, 0.36, 0.5, 0.88,
  0.58, 0.4, 0.7, 0.3, 0.52, 0.86, 0.6, 0.44,
] as const

function MicDemoCard() {
  const v = copy.landing.voice.mic
  const [transcript, setTranscript] = useState('')
  const { listening, level, start, stop } = useSimulatedDictation({
    sample: v.sampleTranscript,
    onTranscript: setTranscript,
  })

  const reset = () => {
    stop()
    setTranscript('')
    haptic('tap')
  }

  const stepIndex = transcript.length > 0 && !listening ? 2 : listening ? 1 : 0

  return (
    <article
      data-slot="landing-voice-mic"
      className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-[28px] border-2 border-ld-ink bg-[#fffdf8] p-4 shadow-[6px_6px_0_var(--ld-ink)] sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-12 size-36 rounded-full border-2 border-ld-ink/10 bg-ld-sky/50"
      />
      <div className="relative flex min-w-0 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ld-ink bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]">
          <MicIcon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-hand text-xs font-bold tracking-wide text-ld-muted uppercase">
            {v.kicker}
          </p>
          <h3 className="mt-1 text-xl leading-tight font-semibold tracking-[-0.03em] sm:text-2xl">
            {v.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-ld-muted sm:text-[15px]">
            {v.body}
          </p>
        </div>
      </div>

      <div className="relative mt-5 rounded-2xl border-2 border-ld-ink/15 bg-white p-3 shadow-[0_16px_34px_-26px_rgba(16,34,82,0.5)] sm:p-4">
        <div className="flex min-w-0 items-start gap-2.5 rounded-xl border border-ld-line bg-ld-card/65 px-2.5 py-2.5 sm:px-3">
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-ld-lemon">
            <PersonaAvatar
              persona={BUILT_IN_PERSONAS[0]!}
              size="sm"
              interactive
              className="size-full border-0 bg-transparent after:hidden"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-[9px] font-semibold tracking-wide text-ld-muted uppercase">
              NiNi · {listening ? v.listeningAction : v.kicker}
            </p>
            <p
              data-slot="landing-voice-transcript"
              aria-live="polite"
              className={cn(
                'mt-1 min-h-[2.6rem] min-w-0 text-[13px] leading-snug font-medium wrap-break-word sm:text-sm',
                transcript ? 'text-ld-ink' : 'text-ld-muted',
              )}
            >
              {transcript ||
                (listening ? `${v.listeningAction}` : v.idleAction)}
              {listening && transcript.length < v.sampleTranscript.length ? (
                <span aria-hidden="true" className="ld-typing-caret ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-ld-blue" />
              ) : null}
            </p>
          </div>
          <DemoMicPill
            listening={listening}
            level={level}
            onStart={() => {
              start()
              haptic('tap')
            }}
            onStop={() => {
              stop()
              haptic('tap')
            }}
            labels={{
              start: v.idleAction,
              stop: copy.mic.stopButton,
              listening: v.listeningAction,
            }}
            dataSlot="landing-voice-mic-pill"
            className={cn(
              'border-ld-ink bg-white text-ld-ink hover:bg-ld-lemon/50',
              listening && 'border-transparent bg-ld-blue text-white hover:bg-ld-blue',
            )}
          />
        </div>

        <div className="mt-3 flex min-w-0 items-center gap-1.5 rounded-xl border border-ld-line bg-white px-2.5 py-2">
          <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-ld-ink/20 bg-ld-card text-ld-muted">
            <SparklesIcon aria-hidden="true" className="size-3.5" />
          </span>
          <p className="min-w-0 flex-1 truncate text-[11px] text-ld-muted sm:text-xs">
            {listening ? copy.landing.dashboard.listeningHover : copy.mic.listeningHover}
          </p>
          <button
            type="button"
            data-slot="landing-voice-reset"
            onClick={reset}
            disabled={!transcript && !listening}
            aria-label={v.reset}
            title={v.reset}
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ld-muted outline-none transition-colors hover:bg-ld-card hover:text-ld-ink focus-visible:ring-2 focus-visible:ring-ld-blue disabled:pointer-events-none disabled:opacity-35"
          >
            <RotateCcwIcon aria-hidden="true" className="size-4" />
          </button>
        </div>

        <ol className="mt-3 grid min-w-0 gap-1.5 sm:grid-cols-3">
          {v.steps.map((step, index) => {
            const active = index === stepIndex
            const done = index < stepIndex
            return (
              <li
                key={step}
                data-slot="landing-voice-step"
                data-state={active ? 'active' : done ? 'done' : 'idle'}
                className={cn(
                  'flex min-h-9 min-w-0 items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] leading-tight font-semibold transition-[background-color,border-color,transform] duration-200',
                  active
                    ? 'border-ld-ink bg-ld-lemon shadow-[1.5px_1.5px_0_var(--ld-ink)]'
                    : done
                      ? 'border-ld-ink/25 bg-ld-mint/60 text-ld-ink'
                      : 'border-ld-line bg-ld-card/50 text-ld-muted',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex size-4.5 shrink-0 items-center justify-center rounded-full border font-mono text-[9px] font-bold',
                    active || done
                      ? 'border-ld-ink bg-white text-ld-ink'
                      : 'border-ld-line bg-white text-ld-muted',
                  )}
                >
                  {done ? <CheckIcon className="size-2.5" strokeWidth={3} /> : index + 1}
                </span>
                <span className="min-w-0 wrap-break-word">{step}</span>
              </li>
            )
          })}
        </ol>
      </div>

      <div className="relative mt-4 flex min-w-0 flex-col gap-2">
        <p className="flex min-w-0 items-start gap-2 rounded-xl border border-dashed border-ld-ink/20 bg-ld-card/55 px-3 py-2.5 text-xs leading-relaxed text-ld-muted">
          <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ld-blue" />
          <span className="min-w-0">
            {v.hint} <strong className="font-semibold text-ld-ink">{v.privacy}</strong>
          </span>
        </p>
        <p className="font-hand text-[11px] leading-snug font-bold text-ld-muted">
          {v.demoNote}
        </p>
      </div>
    </article>
  )
}

function AudioDemoCard() {
  const v = copy.landing.voice.audio
  const { reduced } = useMotionPrefs()
  const [selectedId, setSelectedId] = useState('nini')
  const persona =
    BUILT_IN_PERSONAS.find((item) => item.id === selectedId) ?? BUILT_IN_PERSONAS[0]!
  const playKey = `landing-voice:${persona.id}`
  const src = personaSampleSrc(persona)
  const activeStatus = useVoicePlayer((state) =>
    state.key === playKey ? state.status : 'idle',
  )
  const toggleSample = useVoicePlayer((state) => state.toggleSample)
  const loading = activeStatus === 'loading'
  const playing = activeStatus === 'playing'

  const selectPersona = (id: string) => {
    if (id === selectedId) return
    useVoicePlayer.getState().stop()
    setSelectedId(id)
    haptic('tap')
  }

  return (
    <article
      data-slot="landing-voice-audio"
      className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-[28px] border-2 border-ld-ink bg-[linear-gradient(180deg,#d9ccff_0%,#ffe9f1_58%,#fffdf8_100%)] p-4 shadow-[6px_6px_0_var(--ld-ink)] sm:p-7"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -left-10 size-32 rounded-full border-2 border-ld-ink/10 bg-white/40"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 bottom-16 size-28 rounded-full border-2 border-ld-ink/10 bg-ld-lemon/50"
      />
      <PixelSparkle tone="pink" className="ld-float absolute top-4 right-5 hidden size-5 sm:block" />
      <PixelFlower tone="sky" center="white" className="ld-float ld-float-slow absolute right-8 bottom-5 hidden size-6 md:block" />

      <div className="relative flex min-w-0 items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl border-2 border-ld-ink bg-ld-pink text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]">
          <Volume2Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-hand text-xs font-bold tracking-wide text-ld-muted uppercase">
            {v.kicker}
          </p>
          <h3 className="mt-1 text-xl leading-tight font-semibold tracking-[-0.03em] sm:text-2xl">
            {v.title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-ld-ink/70 sm:text-[15px]">
            {v.body}
          </p>
        </div>
      </div>

      <div
        role="radiogroup"
        aria-label={v.pickAria}
        className="relative mt-4 grid min-w-0 grid-cols-2 gap-1.5 sm:grid-cols-3"
      >
        {BUILT_IN_PERSONAS.map((option) => {
          const selected = option.id === persona.id
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              data-slot="voice-persona-option"
              data-persona-id={option.id}
              aria-checked={selected}
              aria-label={option.name}
              onClick={() => selectPersona(option.id)}
              className={cn(
                'flex min-h-11 min-w-0 items-center gap-2 rounded-xl border-2 px-2 py-1.5 text-left transition-[transform,background-color,border-color,box-shadow] duration-150 motion-reduce:transition-none',
                selected
                  ? 'border-ld-ink bg-white text-ld-ink shadow-[2px_2px_0_var(--ld-ink)]'
                  : 'border-transparent bg-white/55 text-ld-ink/75 hover:-translate-y-0.5 hover:border-ld-ink/25 hover:bg-white/80',
              )}
            >
              <PersonaAvatar
                persona={option}
                size="sm"
                interactive={false}
                className="size-7 shrink-0"
              />
              <span className="min-w-0 flex-1 truncate font-hand text-xs leading-tight font-bold">
                {option.name}
              </span>
            </button>
          )
        })}
      </div>

      <div className="relative mt-4 flex min-w-0 flex-1 flex-col justify-center rounded-[22px] border-2 border-ld-ink bg-[#fffdf8] p-3.5 shadow-[4px_4px_0_var(--ld-ink)] sm:p-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2.5">
          <span className="relative inline-flex shrink-0">
            {playing ? (
              <motion.span
                aria-hidden="true"
                animate={reduced ? undefined : { scale: [1, 1.16, 1], opacity: [0.45, 0.1, 0.45] }}
                transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                className="absolute inset-0 rounded-full border-2 border-ld-blue"
              />
            ) : null}
            <PersonaAvatar
              persona={persona}
              size="lg"
              interactive
              className="relative size-12 sm:size-14"
            />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-hand text-xs font-bold tracking-wide text-ld-muted uppercase">
              {v.replyLabel} · {persona.name}
            </p>
            <p className="mt-0.5 min-w-0 text-sm leading-snug font-semibold tracking-[-0.015em] wrap-break-word sm:text-base">
              “{persona.greeting}”
            </p>
          </div>
        </div>

        <div className="mt-3.5 flex min-w-0 items-center gap-3">
          <button
            type="button"
            data-slot="voice-audio-play"
            aria-label={
              loading
                ? copy.voice.previewLoadingAria.replace('{name}', persona.name)
                : playing
                  ? copy.voice.previewStopAria.replace('{name}', persona.name)
                  : copy.voice.previewAria.replace('{name}', persona.name)
            }
            aria-pressed={loading || playing}
            onClick={() => {
              toggleSample({ key: playKey, src })
              haptic('tap')
            }}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border-2 border-ld-ink px-3.5 text-xs font-bold outline-none transition-[transform,background-color,box-shadow] duration-150 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none',
              playing || loading
                ? 'bg-ld-ink text-white shadow-none'
                : 'bg-ld-lemon text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] hover:-translate-y-0.5 hover:bg-white',
            )}
          >
            {loading ? (
              <Spinner className="size-4 shrink-0" aria-hidden="true" />
            ) : playing ? (
              <SquareIcon aria-hidden="true" className="size-3.5 shrink-0 fill-current" />
            ) : (
              <Volume2Icon aria-hidden="true" className="size-4 shrink-0" />
            )}
            <span>{loading ? copy.voice.loadingShort : playing ? v.stop : v.play}</span>
            {playing ? <AudioBars active className="ml-0.5" /> : null}
          </button>

          <div
            data-slot="voice-equalizer"
            data-state={playing ? 'playing' : 'idle'}
            aria-hidden="true"
            className="flex h-10 min-w-0 flex-1 items-center justify-between gap-[2px] overflow-hidden"
          >
            {EQ_BARS.map((height, index) => (
              <span
                key={index}
                className={cn(
                  'w-[3px] shrink-0 origin-center rounded-full transition-[height,background-color,opacity] duration-200',
                  playing ? 'bg-ld-blue opacity-90' : 'bg-ld-ink/20 opacity-70',
                )}
                style={{
                  height: playing ? `${Math.round(height * 32 + 4)}px` : `${Math.round(height * 14 + 3)}px`,
                  animation:
                    playing && !reduced
                      ? `ld-eq-bounce ${0.62 + (index % 5) * 0.12}s ease-in-out ${index * 0.035}s infinite alternate`
                      : undefined,
                }}
              />
            ))}
          </div>
        </div>

        <p className="mt-3 flex min-w-0 items-start gap-1.5 font-hand text-[11px] leading-snug font-bold text-ld-muted">
          <SparklesIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-ld-blue" />
          <span className="min-w-0">{v.autoPlayNote}</span>
        </p>
      </div>

      <p className="relative mt-3 font-hand text-[11px] leading-snug font-bold text-ld-muted">
        {v.sampleNote}
      </p>
    </article>
  )
}

export function VoiceSection() {
  const v = copy.landing.voice
  return (
    <section
      id="voice"
      data-slot="landing-voice"
      aria-labelledby="landing-voice-title"
      className="ld-section"
    >
      <div className="ld-wrap">
        <Reveal>
          <SectionHead
            kicker={v.eyebrow}
            title={v.title}
            description={v.description}
            id="landing-voice-title"
          />
        </Reveal>
        <div className="mt-10 grid min-w-0 gap-5 lg:grid-cols-2 lg:items-stretch">
          <Reveal>
            <MicDemoCard />
          </Reveal>
          <Reveal delay={0.07}>
            <AudioDemoCard />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
