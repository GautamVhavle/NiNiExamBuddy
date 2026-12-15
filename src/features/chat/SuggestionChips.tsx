// SuggestionChips, one-tap follow-up prompts under the latest reply
// (docs/ai-elements.md §4.7, Suggestion pattern: scroll-fade-x row of Button
// chips). The trailing *Quiz le mera* chip is a clean seam for Task 9.2.
import { motion } from 'motion/react'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { spring, useMotionPrefs } from '@/lib/motion'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'

export type SuggestionChipsProps = {
  suggestions: readonly string[]
  /** Tapping a chip sends its label as the next user message. */
  onSelect: (suggestion: string) => void
  /** Trailing *Quiz le mera* chip, opens the QuizLauncher config (ChatView). */
  onQuiz?: () => void
  /** Got-it stamp highlights the Quiz le mera chip until the next send. */
  quizHighlight?: boolean
  disabled?: boolean
  /** Deterministic key for the rotating header line. */
  headerKey?: string
  showHeader?: boolean
  className?: string
}

export function SuggestionChips({
  suggestions,
  onSelect,
  onQuiz,
  quizHighlight = false,
  disabled = false,
  headerKey = 'suggestions',
  showHeader = true,
  className,
}: SuggestionChipsProps) {
  const { reduced } = useMotionPrefs()
  const items = suggestions
    .map((item) => stripEmDashes(item).trim())
    .filter((item) => item.length > 0)
  if (items.length === 0 && !onQuiz) return null

  return (
    <div
      data-slot="suggestion-chips"
      className={cn('flex min-w-0 flex-col gap-2', className)}
    >
      {showHeader ? (
        <p className="min-w-0 font-hand text-xs text-muted-foreground">
          {pickLine(copy.chat.suggestionsHeader, headerKey)}
        </p>
      ) : null}
      <div
        role="group"
        aria-label={copy.chat.suggestionsAria}
        className="flex scroll-fade-x scrollbar-none gap-2 overflow-x-auto overscroll-x-contain pb-1"
      >
        {items.map((suggestion) => (
          <Button
            key={suggestion}
            type="button"
            variant="tab"
            size="sm"
            className="min-h-11 shrink-0"
            disabled={disabled}
            onClick={() => onSelect(suggestion)}
          >
            {suggestion}
          </Button>
        ))}
        {onQuiz ? (
          <motion.div
            className="shrink-0"
            animate={quizHighlight && !reduced ? { scale: [1, 1.08, 1] } : { scale: 1 }}
            transition={spring.bouncy}
          >
            <Button
              type="button"
              variant="default"
              size="sm"
              data-quiz-highlighted={quizHighlight ? 'true' : undefined}
              className={cn(
                'min-h-11 shrink-0',
                quizHighlight &&
                  'ring-2 ring-hl-1 ring-offset-2 ring-offset-background',
              )}
              disabled={disabled}
              onClick={onQuiz}
            >
              {copy.quiz.launcherTitle}
            </Button>
          </motion.div>
        ) : null}
      </div>
    </div>
  )
}
