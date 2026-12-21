// src/features/quiz/ChitsDialog.tsx, paper cheat-chits for one question:
// Idea chit (nudge), 50-50 chit (two wrong options eliminated) and Answer chit
// (reveals the correct option). Any chit marks the question as hinted.
// Torn paper slips; phone → bottom Drawer, desktop → Dialog; used chits carry
// the `Use ho gaya` stamp. Inventory, categories and reveal behavior unchanged.
import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import {
  CheckIcon,
  KeyRoundIcon,
  LightbulbIcon,
  ScissorsIcon,
  TicketIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { QuizOption, QuizQuestion } from '@shared/types'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer'
import { copy } from '@/copy'
import { useIsMobile } from '@/hooks/use-mobile'
import { duration, spring, useMotionPrefs } from '@/lib/motion'

export type ChitKind = 'idea' | 'fifty' | 'answer'

export type ChitUsage = Record<ChitKind, boolean>

export type ChitTone = 'sticky' | 'hl1' | 'hl2'

export function optionLetter(question: QuizQuestion, optionId: QuizOption['id']): string {
  const index = question.options.findIndex((option) => option.id === optionId)
  return index >= 0 ? String.fromCharCode(65 + index) : optionId.toUpperCase()
}

const CHIT_TONES: Record<ChitTone, { surface: string; edge: string }> = {
  sticky: { surface: 'bg-sticky text-foreground', edge: 'fill-sticky' },
  hl1: { surface: 'bg-hl-1 text-hl-ink', edge: 'fill-hl-1' },
  hl2: { surface: 'bg-hl-2 text-hl-ink', edge: 'fill-hl-2' },
}

// Torn bottom edge, same idea as the storage banner strip: a filled jag plus a
// non-scaling stroke so the ink hairline stays crisp at any slip width.
const CHIT_TORN_FILL =
  'M0 0 H240 V2.2 L231.4 6.6 L222.7 2 L214.1 6.4 L205.5 2.4 L197.2 7.2 L188.6 2.2 L180.1 6.8 L171.5 2.4 L162.8 7.2 L154.2 2.2 L145.7 6.4 L137.1 2.4 L128.5 6.8 L119.9 2.2 L111.3 7.2 L102.7 2.2 L94.2 6.6 L85.6 2.4 L77 6.8 L68.4 2.2 L59.9 7.2 L51.3 2.2 L42.7 6.6 L34.1 2.4 L25.5 6.8 L16.9 2.2 L8.4 7 L0 2.4 Z'
const CHIT_TORN_LINE =
  'M0 2.4 L8.4 7 L16.9 2.2 L25.5 6.8 L34.1 2.4 L42.7 6.6 L51.3 2.2 L59.9 7.2 L68.4 2.2 L77 6.8 L85.6 2.4 L94.2 6.6 L102.7 2.2 L111.3 7.2 L119.9 2.2 L128.5 6.8 L137.1 2.4 L145.7 6.4 L154.2 2.2 L162.8 7.2 L171.5 2.4 L180.1 6.8 L188.6 2.2 L197.2 7.2 L205.5 2.4 L214.1 6.4 L222.7 2 L231.4 6.6 L240 2.2'

function TornBottomEdge({ tone }: { tone: ChitTone }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 240 8"
      preserveAspectRatio="none"
      data-slot="quiz-chit-torn-edge"
      className="pointer-events-none block h-2 w-full"
    >
      <path d={CHIT_TORN_FILL} className={CHIT_TONES[tone].edge} />
      <path
        d={CHIT_TORN_LINE}
        fill="none"
        strokeWidth={2}
        strokeOpacity={0.8}
        vectorEffect="non-scaling-stroke"
        className="stroke-foreground"
      />
    </svg>
  )
}

function UsedStamp() {
  const { reduced } = useMotionPrefs()
  return (
    <motion.span
      data-slot="quiz-chit-used-stamp"
      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.12, rotate: -12 }}
      animate={{ opacity: 1, scale: 1, rotate: -7 }}
      transition={reduced ? { duration: duration.instant } : spring.bouncy}
      className="pointer-events-none inline-flex shrink-0 items-center gap-1 rounded-sm border-2 border-margin bg-paper/90 px-1.5 py-0.5 font-hand text-[0.68rem] leading-none font-bold whitespace-nowrap text-margin ring-2 ring-margin/40 ring-inset"
    >
      <CheckIcon aria-hidden="true" className="size-3 shrink-0" />
      {copy.quiz.chitsUsed}
    </motion.span>
  )
}

export type ChitSlipProps = {
  index: number
  title: string
  hint: string
  used: boolean
  tone: ChitTone
  icon: ReactNode
  /** Paper tilt, e.g. `-rotate-[0.6deg]`. */
  rotate?: string
  onUse?: () => void
  /** Revealed content shown instead of the hint once the chit is used. */
  children?: ReactNode
}

/** One torn paper chit slip. The whole slip is the 44 px pick button. */
export function ChitSlip({
  index,
  title,
  hint,
  used,
  tone,
  icon,
  rotate = '',
  onUse,
  children,
}: ChitSlipProps) {
  return (
    <button
      type="button"
      data-slot="quiz-chit"
      data-chit-index={index}
      data-chit-tone={tone}
      data-used={used ? 'true' : undefined}
      aria-disabled={used}
      data-motion-still
      onClick={() => {
        if (!used) onUse?.()
      }}
      className={cn(
        'relative flex min-h-11 w-full min-w-0 flex-col gap-1.5 rounded-sm border-2 border-b-0 border-foreground/80 px-3 pt-3 pb-0 text-left shadow-ink transition-transform duration-150 ease-out outline-none focus-visible:ring-3 focus-visible:ring-ring motion-reduce:transform-none motion-reduce:transition-none',
        CHIT_TONES[tone].surface,
        !used && 'pointer-fine:hover:-translate-y-0.5 active:translate-y-0.5',
        used && 'cursor-default',
        rotate,
      )}
    >
      <span className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full border border-foreground/70 bg-paper/70 font-mono text-[0.68rem] font-bold text-foreground"
        >
          {index}
        </span>
        <span
          aria-hidden="true"
          className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md border border-foreground/60 bg-paper/70 text-foreground [&_svg]:size-4"
        >
          {icon}
        </span>
        <span className="min-w-0 flex-1 font-hand text-sm leading-snug font-bold wrap-break-word">
          {title}
        </span>
        {used ? <UsedStamp /> : null}
      </span>
      {used && children ? (
        <span
          data-slot="quiz-chit-reveal"
          className="min-w-0 pb-2 text-sm leading-snug wrap-break-word"
        >
          {children}
        </span>
      ) : (
        <span
          data-slot="quiz-chit-hint"
          className="min-w-0 pb-2 font-hand text-xs leading-snug text-current/80 wrap-break-word"
        >
          {hint}
        </span>
      )}
      <TornBottomEdge tone={tone} />
    </button>
  )
}

export type ChitsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  question: QuizQuestion
  used: ChitUsage
  eliminated: readonly QuizOption['id'][]
  onUse: (kind: ChitKind) => void
}

export function ChitsDialog({
  open,
  onOpenChange,
  question,
  used,
  eliminated,
  onUse,
}: ChitsDialogProps) {
  const isMobile = useIsMobile()
  const correctOption = question.options.find((option) => option.id === question.correctId)
  const correctLetter = optionLetter(question, question.correctId)
  const eliminatedLetters = eliminated
    .map((id) => optionLetter(question, id))
    .join(', ')

  const slips = (
    <div data-slot="quiz-chit-list" className="flex min-w-0 flex-col gap-3">
      <ChitSlip
        index={1}
        title={copy.quiz.chitsIdeaTitle}
        hint={copy.quiz.chitsIdeaHint}
        used={used.idea}
        tone="sticky"
        icon={<LightbulbIcon aria-hidden="true" />}
        rotate="-rotate-[0.6deg]"
        onUse={() => onUse('idea')}
      >
        {question.nudge}
      </ChitSlip>

      <ChitSlip
        index={2}
        title={copy.quiz.chitsFiftyTitle}
        hint={copy.quiz.chitsFiftyHint}
        used={used.fifty}
        tone="hl1"
        icon={<ScissorsIcon aria-hidden="true" />}
        rotate="rotate-[0.4deg]"
        onUse={() => onUse('fifty')}
      >
        {copy.quiz.chitsFiftyRevealed.replace('{letters}', eliminatedLetters || 'A, B')}
      </ChitSlip>

      <ChitSlip
        index={3}
        title={copy.quiz.chitsAnswerTitle}
        hint={copy.quiz.chitsAnswerHint}
        used={used.answer}
        tone="hl2"
        icon={<KeyRoundIcon aria-hidden="true" />}
        rotate="-rotate-[0.5deg]"
        onUse={() => onUse('answer')}
      >
        {copy.quiz.chitsAnswerRevealed
          .replace('{letter}', correctLetter)
          .replace('{answer}', correctOption?.text ?? '')}
      </ChitSlip>
    </div>
  )

  const titleTile = (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
    >
      <TicketIcon className="size-5" />
    </span>
  )

  if (isMobile) {
    return (
    <Drawer open={open} onOpenChange={onOpenChange} showSwipeHandle swipeDirection="down">
      <DrawerContent className="max-h-[calc(100dvh-2.5rem)] bg-paper text-foreground">
        <div data-slot="quiz-chits-drawer" className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex min-w-0 shrink-0 items-start gap-3 px-4 pt-2 pb-1">
            {titleTile}
            <DrawerHeader className="min-w-0 flex-1 gap-0.5 p-0 text-left">
              <DrawerTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                {copy.quiz.chitsTitle}
              </DrawerTitle>
              <DrawerDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.quiz.chitsDescription}
              </DrawerDescription>
            </DrawerHeader>
            <DrawerClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" className="size-5" />
            </DrawerClose>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-[max(env(safe-area-inset-bottom),1rem)]">
            {slips}
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  )
}

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[calc(100%-1.5rem)] gap-3 overflow-y-auto overscroll-contain rounded-xl border-2 border-foreground/80 bg-paper p-4 text-foreground shadow-ink ring-0 sm:max-w-md"
      >
        <div data-slot="quiz-chits-dialog" className="flex min-w-0 flex-col gap-3">
          <div className="flex min-w-0 items-start gap-3">
            {titleTile}
            <DialogHeader className="min-w-0 flex-1 gap-0.5 text-left">
              <DialogTitle className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                {copy.quiz.chitsTitle}
              </DialogTitle>
              <DialogDescription className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {copy.quiz.chitsDescription}
              </DialogDescription>
            </DialogHeader>
            <DialogClose
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.common.close}
                />
              }
            >
              <XIcon aria-hidden="true" className="size-5" />
            </DialogClose>
          </div>
          {slips}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ChitsDialog
