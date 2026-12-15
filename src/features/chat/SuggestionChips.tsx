// SuggestionChips — one-tap follow-up prompts under the latest reply
// (docs/ai-elements.md §4.7, Suggestion pattern: scroll-fade-x row of Button
// chips). The trailing *Quiz le mera* chip is a clean seam for Task 9.2.
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { cn } from 'cn'

export type SuggestionChipsProps = {
  suggestions: readonly string[]
  /** Tapping a chip sends its label as the next user message. */
  onSelect: (suggestion: string) => void
  /** Task 9.2 seam: renders the trailing Quiz le mera chip when provided. */
  onQuiz?: () => void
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
  disabled = false,
  headerKey = 'suggestions',
  showHeader = true,
  className,
}: SuggestionChipsProps) {
  const items = suggestions.filter((item) => item.trim().length > 0)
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
          <Button
            type="button"
            variant="default"
            size="sm"
            className="min-h-11 shrink-0"
            disabled={disabled}
            onClick={onQuiz}
          >
            {copy.quiz.launcherTitle}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
