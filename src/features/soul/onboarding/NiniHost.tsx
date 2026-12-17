// NiNi's stage: the live mascot beside a sticky-note speech bubble holding the
// step's question (Figtree 600) and an aside slot (Kalam) for sarcasm, nudges
// and reactions. The question is the QuestionnaireTitle, wired to the step's
// fieldset via aria-labelledby.
import { cn } from 'cn'
import { Mascot } from '@/components/brand/Mascot'
import type { MascotMood } from '@/components/brand/Mascot'
import { QuestionnaireTitle } from '@/components/ui/questionnaire'

export type NiniAsideTone = 'aside' | 'nudge' | 'reaction'

export type NiniHostProps = {
  question: string
  questionId: string
  /** What the aside slot shows right now: nudge, reaction or the step aside. */
  aside: string
  asideTone: NiniAsideTone
  mood: MascotMood
  reduced: boolean
}

export function NiniHost({ question, questionId, aside, asideTone, mood }: NiniHostProps) {
  return (
    <div data-slot="nini-host" className="flex shrink-0 items-start gap-2 sm:gap-3">
      <Mascot
        size="xl"
        mood={mood}
        interactive
        className="[@media(max-height:600px)]:size-12 [@media(max-height:420px)]:hidden"
      />
      <div className="relative min-w-0 flex-1">
        <span
          aria-hidden="true"
          className="absolute top-4 -left-[7px] size-3 rotate-45 border-b-2 border-l-2 border-foreground/80 bg-sticky"
        />
        <div
          data-slot="nini-bubble"
          className="relative rounded-xl border-2 border-foreground/80 bg-sticky px-3.5 py-2.5 text-foreground shadow-ink sm:px-4 sm:py-3 [@media(max-height:500px)]:py-1.5"
        >
          <QuestionnaireTitle
            id={questionId}
            render={<h2 tabIndex={-1} />}
            className="m-0 min-w-0 font-sans text-[length:clamp(1.125rem,4vh,1.5rem)] leading-snug font-semibold tracking-tight text-balance text-foreground outline-none"
          >
            {question}
          </QuestionnaireTitle>
          <p
            data-slot="nini-aside"
            data-tone={asideTone}
            className={cn(
              'mt-1.5 min-w-0 font-hand text-sm leading-snug text-balance [@media(max-height:500px)]:mt-0.5',
              asideTone === 'nudge' ? 'font-bold text-destructive' : 'text-foreground/80',
            )}
          >
            {aside}
          </p>
        </div>
      </div>
    </div>
  )
}
