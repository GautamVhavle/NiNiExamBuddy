// src/features/chat/LearnProbeCard.tsx, occasional self-learning question under
// the latest reply (docs/ai-engineering §6.6, design-system §3): one small
// sticky note, 2 to 4 paper-tab answers, the scope said before tapping, and a
// saved confirmation with undo. Presentational; ChatView owns persistence.
import { useId } from 'react'
import { motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { Link } from 'react-router'
import {
  CheckIcon,
  FolderIcon,
  Globe2Icon,
  MessageSquareIcon,
  Undo2Icon,
} from 'lucide-react'
import { cn } from 'cn'
import type { LearnProbe, LearnProbeOption, LearnScope } from '@shared/types'
import { Mascot } from '@/components/brand/Mascot'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { learnScopeLabel, learnScopeNote } from '@/features/learnings/scope'

export type LearnProbeSaved = {
  noteId: string
  optionId: string
  insight: string
  scope: LearnScope
}

export type LearnProbeCardProps = {
  probe: LearnProbe
  folderName?: string | null
  saved?: LearnProbeSaved | null
  pending?: boolean
  onPick?: (option: LearnProbeOption) => void
  onDismiss?: () => void
  onUndo?: (noteId: string) => void
  /** Play the sticky-note slap entrance (fresh probes); historical samples pass false. */
  animateIn?: boolean
  className?: string
}

const SLAP_VARIANTS: Variants = {
  hidden: { opacity: 0, scale: 1.04, y: 8, rotate: -1.2 },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    rotate: 0,
    transition: spring.bouncy,
  },
}

const FADE_VARIANTS: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.base, ease: ease.out },
  },
}

function ScopeIcon({ scope }: { scope: LearnScope }) {
  if (scope === 'global') return <Globe2Icon aria-hidden="true" className="size-3.5 shrink-0" />
  if (scope === 'folder') return <FolderIcon aria-hidden="true" className="size-3.5 shrink-0" />
  return <MessageSquareIcon aria-hidden="true" className="size-3.5 shrink-0" />
}

/**
 * One occasional self-learning question: NiNi asks, the learner taps one
 * option (or skips), and the saved note is shown with undo and a Settings
 * link. The scope sentence appears before answering so nothing is a surprise.
 */
export function LearnProbeCard({
  probe,
  folderName = null,
  saved = null,
  pending = false,
  onPick,
  onDismiss,
  onUndo,
  animateIn = true,
  className,
}: LearnProbeCardProps) {
  const { reduced } = useMotionPrefs()
  const scopeLineId = useId()
  const statusText = saved
    ? copy.learn.savedAnnounce.replace('{insight}', saved.insight)
    : copy.learn.announce.replace('{question}', probe.question)

  return (
    <motion.section
      data-slot="learn-probe"
      data-state={saved ? 'saved' : 'asking'}
      data-scope={probe.scope}
      role="group"
      aria-label={copy.learn.groupAria}
      variants={reduced ? FADE_VARIANTS : SLAP_VARIANTS}
      initial={animateIn ? 'hidden' : false}
      animate="visible"
      className={cn(
        'relative min-w-0 max-w-2xl rounded-[8px] border-2 border-foreground/80 bg-sticky px-3.5 pt-4 pb-3 text-foreground shadow-ink sm:px-4',
        className,
      )}
    >
      <span
        aria-hidden="true"
        data-slot="learn-probe-tape"
        className="pointer-events-none absolute -top-2 left-6 h-3.5 w-12 max-w-[40%] -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-1/80"
      />
      <span
        data-slot="learn-probe-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {statusText}
      </span>

      <div className="flex min-w-0 items-start gap-2.5">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-foreground/60 bg-paper"
        >
          <Mascot mood="curious" size="sm" decorative />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
            {copy.learn.eyebrow}
          </p>
          <p className="min-w-0 text-[15px] leading-snug font-semibold text-foreground wrap-break-word [overflow-wrap:anywhere] sm:text-base">
            {probe.question}
          </p>
        </div>
      </div>

      {saved ? (
        <div data-slot="learn-probe-saved" className="mt-2.5 flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 items-start gap-2">
            <span
              aria-hidden="true"
              className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md border border-foreground/30 bg-hl-3 text-hl-ink"
            >
              <CheckIcon className="size-3.5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
                {copy.learn.savedLabel}
              </p>
              <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
                {saved.insight}
              </p>
              <p
                data-slot="learn-probe-scope"
                className="mt-0.5 inline-flex min-w-0 items-center gap-1.5 font-hand text-xs leading-snug font-bold text-foreground/80"
              >
                <ScopeIcon scope={saved.scope} />
                <span className="min-w-0 wrap-break-word">
                  {learnScopeLabel(saved.scope, folderName)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-1">
            {onUndo ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="min-h-11 shrink-0 gap-1.5 px-2 font-hand text-xs font-bold text-foreground underline decoration-2 underline-offset-2 hover:bg-foreground/10"
                aria-label={copy.learn.undoAria.replace('{text}', saved.insight)}
                onClick={() => onUndo(saved.noteId)}
              >
                <Undo2Icon aria-hidden="true" className="size-3.5" />
                {copy.learn.undo}
              </Button>
            ) : null}
            <Link
              to="/settings/learnings"
              aria-label={copy.learn.allLinkAria}
              className="inline-flex min-h-11 items-center rounded-sm px-2 font-hand text-xs font-bold text-foreground underline decoration-2 underline-offset-2 outline-none hover:bg-foreground/10 focus-visible:ring-3 focus-visible:ring-ring"
            >
              {copy.learn.allLink}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <p
            id={scopeLineId}
            data-slot="learn-probe-scope"
            className="mt-2.5 flex min-w-0 items-center gap-1.5 font-hand text-xs leading-snug font-bold text-foreground/80"
          >
            <ScopeIcon scope={probe.scope} />
            <span className="min-w-0 wrap-break-word">
              {learnScopeNote(probe.scope, folderName)}
            </span>
          </p>
          <div
            role="group"
            aria-label={copy.learn.optionsLabel}
            className="mt-2.5 flex min-w-0 flex-col gap-2 sm:flex-row sm:flex-wrap"
          >
            {probe.options.map((option) => (
              <Button
                key={option.id}
                type="button"
                variant="tab"
                size="sm"
                data-slot="learn-probe-option"
                data-option-id={option.id}
                className="h-auto min-h-11 min-w-0 max-w-full justify-start gap-1.5 px-3 py-2 text-left font-hand text-sm leading-snug whitespace-normal sm:w-auto"
                aria-label={copy.learn.optionAria.replace('{label}', option.label)}
                aria-describedby={scopeLineId}
                disabled={pending}
                onClick={() => onPick?.(option)}
              >
                {option.label}
              </Button>
            ))}
          </div>
          <div className="mt-2 flex min-w-0 items-center justify-between gap-2">
            <span className="inline-flex min-w-0 items-center gap-1.5 font-hand text-xs font-bold text-muted-foreground">
              {pending ? (
                <>
                  <Spinner aria-hidden="true" className="size-3.5 shrink-0" />
                  <span className="min-w-0 wrap-break-word">{copy.learn.saving}</span>
                </>
              ) : null}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="min-h-11 shrink-0 px-2 font-hand text-xs font-bold text-foreground underline decoration-2 underline-offset-2 hover:bg-foreground/10"
              aria-label={copy.learn.dismissAria}
              onClick={onDismiss}
            >
              {copy.learn.dismiss}
            </Button>
          </div>
        </>
      )}
    </motion.section>
  )
}
