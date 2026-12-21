// Remix source note (taped sticky paper) and new-character tip, styled as
// build-room desk notes. Existing copy and slots stay intact.
import { SparklesIcon } from 'lucide-react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'
import { PersonaAvatar } from '../PersonaAvatar'

export type EditorSourceNoteProps =
  | {
      mode: 'new'
      className?: string
    }
  | {
      mode: 'remix'
      base: PersonaConfig
      sourceName?: string
      builtInRoute?: boolean
      className?: string
    }

export function EditorSourceNote(props: EditorSourceNoteProps) {
  if (props.mode === 'new') {
    return (
      <div
        data-slot="new-character-banner"
        className={cn(
          'flex min-w-0 items-start gap-2 rounded-xl border-2 border-dashed border-foreground/40 bg-card/50 px-3 py-2.5',
          props.className,
        )}
      >
        <SparklesIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.editor.newBanner}
        </p>
      </div>
    )
  }

  const { base, sourceName, builtInRoute } = props
  return (
    <div
      data-slot="remix-source-banner"
      className={cn(
        'relative flex min-w-0 flex-wrap items-start gap-3 rounded-xl border-2 border-foreground/80 bg-sticky p-3 pt-4 text-foreground shadow-ink',
        props.className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-2 left-5 h-3.5 w-12 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
      />
      <span
        data-slot="character-avatar-frame"
        className="relative flex size-12 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-card shadow-ink"
      >
        <PersonaAvatar persona={base} size="default" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="min-w-0 font-display text-sm leading-tight font-semibold wrap-break-word">
            {copy.characters.editor.remixBannerTitle.replace(
              '{name}',
              sourceName ?? base.name,
            )}
          </span>
          <Badge variant="hand" className="shrink-0">
            {copy.characters.remix}
          </Badge>
          <Badge variant="secondary" className="shrink-0">
            {copy.characters.editor.remixOriginalSafe}
          </Badge>
        </div>
        <p className="min-w-0 text-xs leading-relaxed text-foreground/80 wrap-break-word">
          {builtInRoute
            ? copy.characters.editor.remixBannerBuiltIn
            : copy.characters.editor.remixBannerCustom}
        </p>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.characters.editor.remixNameHint}
        </p>
      </div>
    </div>
  )
}
