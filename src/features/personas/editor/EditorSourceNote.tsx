// Remix source note (taped sticky paper), styled as a build-room desk note.
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { copy } from '@/copy'
import { PersonaAvatar } from '../PersonaAvatar'

export type EditorSourceNoteProps = {
  base: PersonaConfig
  sourceName?: string
  builtInRoute?: boolean
  className?: string
}

export function EditorSourceNote({
  base,
  sourceName,
  builtInRoute,
  className,
}: EditorSourceNoteProps) {
  return (
    <div
      data-slot="remix-source-banner"
      className={cn(
        'relative flex min-w-0 flex-wrap items-start gap-3 rounded-xl border-2 border-foreground/80 bg-sticky p-3 pt-4 text-foreground shadow-ink',
        className,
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
