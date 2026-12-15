// src/features/quiz/ChitsDialog.tsx, paper cheat-chits for one question:
// Idea chit (nudge), 50-50 chit (two wrong options eliminated) and Answer chit
// (reveals the correct option). Any chit marks the question as hinted.
import { TicketIcon } from 'lucide-react'
import { cn } from 'cn'
import type { QuizOption, QuizQuestion } from '@shared/types'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { copy } from '@/copy'

export type ChitKind = 'idea' | 'fifty' | 'answer'

export type ChitUsage = Record<ChitKind, boolean>

export function optionLetter(question: QuizQuestion, optionId: QuizOption['id']): string {
  const index = question.options.findIndex((option) => option.id === optionId)
  return index >= 0 ? String.fromCharCode(65 + index) : optionId.toUpperCase()
}

type ChitCardProps = {
  index: number
  title: string
  hint: string
  used: boolean
  tone: 'sticky' | 'hl1' | 'hl2'
  rotate: string
  onUse: () => void
  children?: React.ReactNode
}

function ChitCard({ index, title, hint, used, tone, rotate, onUse, children }: ChitCardProps) {
  return (
    <button
      type="button"
      data-slot="quiz-chit"
      data-chit-index={index}
      data-used={used ? 'true' : undefined}
      aria-disabled={used}
      onClick={() => {
        if (!used) onUse()
      }}
      className={cn(
        'relative flex min-w-0 w-full flex-col gap-1.5 rounded-sm border-2 border-foreground/80 px-3 py-3 text-left text-foreground shadow-ink transition-transform outline-none focus-visible:ring-3 focus-visible:ring-ring',
        tone === 'sticky' && 'bg-sticky',
        tone === 'hl1' && 'bg-hl-1 text-hl-ink',
        tone === 'hl2' && 'bg-hl-2 text-hl-ink',
        !used && 'hover:-translate-y-0.5 active:translate-y-0.5',
        used && 'cursor-default opacity-95',
        rotate,
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-foreground/70 bg-paper/70 font-mono text-[0.68rem] font-bold text-foreground">
          {index}
        </span>
        <span className="min-w-0 flex-1 font-hand text-sm font-bold wrap-break-word">
          {title}
        </span>
        {used ? (
          <span className="shrink-0 rounded-full border border-foreground/60 bg-paper/70 px-2 py-0.5 font-hand text-[0.68rem] font-bold text-foreground">
            {copy.quiz.chitsUsed}
          </span>
        ) : null}
      </span>
      {used && children ? (
        <span className="min-w-0 text-sm leading-snug wrap-break-word">{children}</span>
      ) : (
        <span className="min-w-0 font-hand text-xs leading-snug text-current/80 wrap-break-word">
          {hint}
        </span>
      )}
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
  const correctOption = question.options.find((option) => option.id === question.correctId)
  const correctLetter = optionLetter(question, question.correctId)
  const eliminatedLetters = eliminated
    .map((id) => optionLetter(question, id))
    .join(', ')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-1.5rem)] w-full max-w-[calc(100%-1.5rem)] gap-3 overflow-y-auto overscroll-contain p-4 sm:max-w-md">
        <DialogHeader className="flex-row items-start gap-3 pr-8 text-left">
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
          >
            <TicketIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <DialogTitle className="font-display text-lg leading-tight text-foreground">
              {copy.quiz.chitsTitle}
            </DialogTitle>
            <DialogDescription className="font-hand text-xs leading-snug text-muted-foreground">
              {copy.quiz.chitsDescription}
            </DialogDescription>
          </div>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-2.5">
          <ChitCard
            index={1}
            title={copy.quiz.chitsIdeaTitle}
            hint={copy.quiz.chitsIdeaHint}
            used={used.idea}
            tone="sticky"
            rotate="-rotate-[0.6deg]"
            onUse={() => onUse('idea')}
          >
            {question.nudge}
          </ChitCard>

          <ChitCard
            index={2}
            title={copy.quiz.chitsFiftyTitle}
            hint={copy.quiz.chitsFiftyHint}
            used={used.fifty}
            tone="hl1"
            rotate="rotate-[0.4deg]"
            onUse={() => onUse('fifty')}
          >
            {copy.quiz.chitsFiftyRevealed.replace('{letters}', eliminatedLetters || 'A, B')}
          </ChitCard>

          <ChitCard
            index={3}
            title={copy.quiz.chitsAnswerTitle}
            hint={copy.quiz.chitsAnswerHint}
            used={used.answer}
            tone="hl2"
            rotate="-rotate-[0.5deg]"
            onUse={() => onUse('answer')}
          >
            {copy.quiz.chitsAnswerRevealed
              .replace('{letter}', correctLetter)
              .replace('{answer}', correctOption?.text ?? '')}
          </ChitCard>
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default ChitsDialog
