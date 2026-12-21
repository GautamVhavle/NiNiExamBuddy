// Character editor "build room" paper sheet: progress pill, four step cards
// with tick/error marks (driven by existing validation) and the section body.
import type { ReactNode } from 'react'
import { CheckIcon, CircleAlertIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { EDITOR_SECTION_IDS, countReadySections } from './section-status'
import type { EditorSectionId, EditorSectionStatus } from './section-status'

const SECTION_LABELS: Record<EditorSectionId, string> = {
  basics: copy.characters.editor.sectionBasics,
  soul: copy.characters.editor.sectionSoul,
  teaching: copy.characters.editor.sectionTeaching,
  signature: copy.characters.editor.sectionSignature,
}

const STATUS_LABELS: Record<EditorSectionStatus, string> = {
  done: copy.characters.editor.sectionStatusDone,
  error: copy.characters.editor.sectionStatusError,
  todo: copy.characters.editor.sectionStatusTodo,
}

export type EditorBuildRoomProps = {
  section: EditorSectionId
  onSectionChange: (section: EditorSectionId) => void
  statuses: Record<EditorSectionId, EditorSectionStatus>
  children: ReactNode
  className?: string
}

function isEditorSectionId(value: string): value is EditorSectionId {
  return (EDITOR_SECTION_IDS as readonly string[]).includes(value)
}

export function EditorBuildRoom({
  section,
  onSectionChange,
  statuses,
  children,
  className,
}: EditorBuildRoomProps) {
  const ready = countReadySections(statuses)
  const total = EDITOR_SECTION_IDS.length

  return (
    <Tabs
      value={section}
      onValueChange={(next) => {
        if (typeof next === 'string' && isEditorSectionId(next)) {
          onSectionChange(next)
        }
      }}
      className={cn('min-w-0 gap-0', className)}
    >
      <div
        data-slot="editor-build-room"
        className="flex min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink"
      >
        <div className="flex min-w-0 flex-col gap-2.5 border-b-2 border-foreground/80 bg-card/60 p-3 sm:p-4">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
              {copy.characters.editor.buildRoomLabel}
            </p>
            <p
              data-slot="editor-section-progress"
              className="shrink-0 rounded-full border border-foreground/25 bg-paper px-2 py-0.5 font-hand text-xs leading-none font-bold text-foreground tabular-nums"
            >
              {copy.characters.editor.sectionsProgress
                .replace('{done}', String(ready))
                .replace('{total}', String(total))}
            </p>
          </div>
          <TabsList
            aria-label={copy.characters.editor.sectionsAria}
            className="grid h-auto! min-h-0 w-full grid-cols-2 gap-2 rounded-none bg-transparent p-0"
          >
            {EDITOR_SECTION_IDS.map((id, index) => {
              const status = statuses[id]
              const label = SECTION_LABELS[id]
              return (
                <TabsTrigger
                  key={id}
                  value={id}
                  data-invalid={status === 'error' ? 'true' : undefined}
                  data-section={id}
                  data-status={status}
                  title={label}
                  className={cn(
                    'h-auto! min-h-12 min-w-0 items-center justify-start gap-1.5 rounded-lg border-2 border-foreground/25 bg-paper px-2 py-2 text-left whitespace-normal text-foreground/80 shadow-none',
                    'transition-[background-color,border-color,color,box-shadow] duration-150 ease-out motion-reduce:transition-none',
                    'hover:border-foreground/50 hover:bg-card hover:text-foreground',
                    'data-active:border-foreground/80 data-active:bg-card data-active:text-foreground data-active:shadow-ink',
                    'data-[status=error]:border-destructive/70 data-[status=error]:text-destructive',
                    'after:hidden',
                  )}
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-5 shrink-0 items-center justify-center rounded-md border font-mono text-[0.65rem] leading-none font-bold',
                      status === 'error'
                        ? 'border-destructive/60 bg-destructive/10 text-destructive'
                        : status === 'done'
                          ? 'border-foreground/60 bg-hl-3 text-hl-ink'
                          : 'border-foreground/30 bg-paper text-muted-foreground',
                    )}
                  >
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-hand text-xs leading-tight font-bold sm:text-sm">
                    {label}
                  </span>
                  {status === 'done' ? (
                    <CheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-success" />
                  ) : status === 'error' ? (
                    <CircleAlertIcon aria-hidden="true" className="size-3.5 shrink-0 text-destructive" />
                  ) : (
                    <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-border" />
                  )}
                  <span className="sr-only">, {STATUS_LABELS[status]}</span>
                </TabsTrigger>
              )
            })}
          </TabsList>
        </div>
        <div className="min-w-0 p-3 sm:p-4">{children}</div>
      </div>
    </Tabs>
  )
}
