// SuggestionChips, follow-up paper tabs under the latest completed reply
// (docs/ai-elements.md §4.7 Suggestion pattern; docs/design-system.md §3, §7).
// Long Hinglish labels wrap up to two lines inside a capped tab width; the
// trailing *Quiz le mera* chip is a primary paper tab that opens the quiz
// launcher. The row keeps native horizontal scroll with scroll-fade-x.
import type { Variants } from 'motion/react'
import { motion } from 'motion/react'
import { ArrowUpRightIcon, GraduationCapIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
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
  /**
   * Stagger the paper tabs in when the newest reply completes. Historical
   * suggestions keep the default false and mount static; reduced motion fades.
   */
  animateIn?: boolean
  disabled?: boolean
  /** Deterministic key for the rotating header line. */
  headerKey?: string
  showHeader?: boolean
  className?: string
}

// Design-system §3 rule 5: stagger <= 40 ms per item, max 6 items.
const STAGGER_S = 0.03
const MAX_STAGGER_ITEMS = 6

const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

function chipVariants(index: number, reduced: boolean): Variants {
  if (reduced) return fadeVariants
  return {
    hidden: { opacity: 0, y: 6 },
    visible: {
      opacity: 1,
      y: 0,
      transition: {
        duration: duration.base,
        ease: ease.out,
        delay: Math.min(index, MAX_STAGGER_ITEMS - 1) * STAGGER_S,
      },
    },
  }
}

const TAB_CLASS =
  "relative h-auto min-h-11 max-w-64 shrink-0 justify-start gap-1.5 px-3 pt-1.5 pb-2.5 text-left text-sm leading-snug after:pointer-events-none after:absolute after:inset-x-2 after:bottom-1 after:h-1 after:rounded-full after:bg-hl-1/60 after:content-['']"

const QUIZ_TAB_CLASS =
  "relative h-auto min-h-11 max-w-64 shrink-0 justify-start gap-1.5 rounded-md border-2 border-foreground/80 px-3 pt-1.5 pb-2.5 text-left font-hand text-sm font-bold leading-snug whitespace-normal text-primary-foreground shadow-ink pointer-fine:hover:bg-primary/80 active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none after:pointer-events-none after:absolute after:inset-x-2 after:bottom-1 after:h-1 after:rounded-full after:bg-hl-1/70 after:content-['']"

const ARROW_CLASS =
  'size-3.5 shrink-0 -translate-x-0.5 opacity-0 transition-[opacity,transform] duration-150 ease-out group-active/button:translate-x-0 group-active/button:opacity-100 motion-reduce:translate-x-0 motion-reduce:transition-none'

export function SuggestionChips({
  suggestions,
  onSelect,
  onQuiz,
  quizHighlight = false,
  animateIn = false,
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
      data-animate-in={animateIn ? 'true' : undefined}
      className={cn('flex min-w-0 flex-col gap-2', className)}
    >
      {showHeader ? (
        <p
          data-slot="suggestion-header"
          className="min-w-0 font-hand text-xs text-muted-foreground"
        >
          {pickLine(copy.chat.suggestionsHeader, headerKey)}
        </p>
      ) : null}
      <div
        role="group"
        aria-label={copy.chat.suggestionsAria}
        className="scroll-fade-x scrollbar-none flex items-start gap-2 overflow-x-auto overscroll-x-contain px-0.5 pt-0.5 pb-2"
      >
        {items.map((suggestion, index) => (
          <motion.div
            key={suggestion}
            variants={chipVariants(index, reduced)}
            initial={animateIn ? 'hidden' : false}
            animate="visible"
            data-slot="suggestion-item"
            className="flex min-w-0 max-w-full shrink-0"
          >
            <Button
              type="button"
              variant="tab"
              size="sm"
              title={suggestion}
              className={cn(TAB_CLASS)}
              disabled={disabled}
              onClick={() => onSelect(suggestion)}
            >
              <span className="line-clamp-2 min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                {suggestion}
              </span>
              <ArrowUpRightIcon
                aria-hidden="true"
                data-slot="suggestion-arrow"
                className={ARROW_CLASS}
              />
            </Button>
          </motion.div>
        ))}
        {onQuiz ? (
          <motion.div
            key="quiz"
            variants={chipVariants(items.length, reduced)}
            initial={animateIn ? 'hidden' : false}
            animate="visible"
            data-slot="suggestion-item"
            className="flex min-w-0 shrink-0"
          >
            <motion.div
              className="flex min-w-0 shrink-0"
              animate={
                quizHighlight && !reduced ? { scale: [1, 1.08, 1] } : { scale: 1 }
              }
              transition={spring.bouncy}
            >
              <Button
                type="button"
                variant="default"
                size="sm"
                data-quiz-highlighted={quizHighlight ? 'true' : undefined}
                className={cn(
                  QUIZ_TAB_CLASS,
                  quizHighlight &&
                    'ring-2 ring-hl-1 ring-offset-2 ring-offset-background',
                )}
                disabled={disabled}
                onClick={onQuiz}
              >
                <GraduationCapIcon aria-hidden="true" className="size-4 shrink-0" />
                <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                  {copy.quiz.launcherTitle}
                </span>
                <ArrowUpRightIcon
                  aria-hidden="true"
                  data-slot="suggestion-arrow"
                  className={ARROW_CLASS}
                />
              </Button>
            </motion.div>
          </motion.div>
        ) : null}
      </div>
    </div>
  )
}
