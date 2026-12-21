// Signature-step intro preview: a paper sheet showing how the draft character
// will introduce itself in chat (accent band, avatar, name, role, tagline,
// greeting, catchphrases and style/roast summary). Presentation only.
import type { PersonaConfig } from '@shared/types'
import { cn } from 'cn'
import { copy } from '@/copy'
import { personaAccentBand, personaCastRole } from '../character-card'
import { PersonaAvatar } from '../PersonaAvatar'

export type PersonaSummaryCardProps = {
  persona: PersonaConfig
  className?: string
}

export function PersonaSummaryCard({
  persona,
  className,
}: PersonaSummaryCardProps) {
  const role = personaCastRole(persona)
  const tagline = persona.tagline.trim()
  const greeting = persona.greeting.trim()
  const styleLabel =
    copy.onboarding.styleOptions[persona.style]?.label ?? persona.style

  return (
    <section
      data-slot="editor-persona-summary"
      aria-label={copy.characters.editor.summaryTitle}
      className={cn(
        'flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className={cn(
          'h-2 w-full shrink-0 border-b-2 border-foreground/80',
          personaAccentBand(persona.accent),
        )}
      />
      <div className="flex min-w-0 flex-col gap-3 p-3 sm:p-4">
        <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
          <p className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.editor.summaryTitle}
          </p>
          <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.characters.editor.summaryHint}
          </p>
        </div>
        <div className="flex min-w-0 items-start gap-3">
          <span
            data-slot="editor-summary-avatar"
            className="relative flex size-14 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-card shadow-ink"
          >
            <PersonaAvatar persona={persona} size="lg" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h3 className="min-w-0 font-display text-lg leading-tight wrap-break-word">
              {persona.name}
            </h3>
            {role ? (
              <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                {role}
              </p>
            ) : null}
            <p
              className={cn(
                'min-w-0 text-xs leading-snug wrap-break-word',
                tagline
                  ? 'text-muted-foreground'
                  : 'font-hand text-muted-foreground/80',
              )}
            >
              {tagline || copy.characters.noTagline}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1 rounded-lg border border-dashed border-foreground/35 bg-card/50 p-3">
          <p className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.editor.summaryGreetingLabel}
          </p>
          <p
            className={cn(
              'min-h-10 min-w-0 text-sm leading-relaxed wrap-break-word',
              greeting ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {greeting || copy.characters.editor.summaryGreetingEmpty}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="font-hand text-xs font-bold text-muted-foreground">
            {copy.characters.editor.catchphrasesLabel}
          </p>
          {persona.catchphrases.length > 0 ? (
            <div className="flex min-w-0 flex-wrap gap-1.5">
              {persona.catchphrases.map((phrase, index) => (
                <span
                  key={`${index}-${phrase}`}
                  className="max-w-full rounded-full border-2 border-foreground/70 bg-hl-1 px-2.5 py-1 font-hand text-xs leading-snug font-bold text-hl-ink wrap-break-word [overflow-wrap:anywhere]"
                >
                  {phrase}
                </span>
              ))}
            </div>
          ) : (
            <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.characters.editor.summaryCatchphraseEmpty}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t border-dashed border-foreground/25 pt-2 font-hand text-xs leading-snug text-muted-foreground">
          <span className="min-w-0 wrap-break-word">
            {copy.characters.editor.styleLabel}: {styleLabel}
          </span>
          <span className="min-w-0 wrap-break-word">
            {copy.characters.editor.sarcasmLabel}: {persona.sarcasm}/5
          </span>
        </div>
      </div>
    </section>
  )
}
