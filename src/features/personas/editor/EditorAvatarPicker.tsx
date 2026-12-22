// Basics-step avatar picker: a dashed paper dropzone (click or drag an image,
// existing limits enforced by the caller) and the eight original pixel buddy
// presets as live previews. All parsing/validation stays in CharacterEditor.
import { useRef, useState } from 'react'
import type { ChangeEvent, DragEvent, MouseEvent } from 'react'
import { CheckIcon, ImagePlusIcon, XIcon } from 'lucide-react'
import { cn } from 'cn'
import type { PersonaConfig } from '@shared/types'
import { PixelBuddy } from '@/components/brand/PixelBuddy'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { pixelCharacterIdFromAvatar } from '@/lib/pixel-buddies/avatar'
import { PERSONA_AVATAR_PRESETS } from '../character-card'
import { PersonaAvatar } from '../PersonaAvatar'

export type EditorAvatarPickerProps = {
  avatar?: string
  inputId: string
  labelId: string
  invalid?: boolean
  previewPersona: PersonaConfig
  onPickAvatar: (avatar: string | undefined) => void
  onRemoveAvatar: () => void
  onFile: (file: File) => void
  className?: string
}

export function EditorAvatarPicker({
  avatar,
  inputId,
  labelId,
  invalid = false,
  previewPersona,
  onPickAvatar,
  onRemoveAvatar,
  onFile,
  className,
}: EditorAvatarPickerProps) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) onFile(file)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (!Array.from(event.dataTransfer.types).includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    if (!dragging) setDragging(true)
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    const related = event.relatedTarget
    if (related instanceof Node && event.currentTarget.contains(related)) return
    setDragging(false)
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files?.[0]
    if (file) onFile(file)
  }

  const handleZoneClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target
    if (target instanceof Element && target.closest('button, a, input, label')) {
      return
    }
    fileRef.current?.click()
  }

  const presetsLabelId = `${inputId}-presets-label`

  return (
    <div
      data-slot="editor-avatar-picker"
      className={cn('@container flex min-w-0 flex-col gap-3', className)}
    >
      <div
        role="group"
        aria-labelledby={labelId}
        data-slot="editor-avatar-dropzone"
        data-dragover={dragging ? 'true' : undefined}
        onClick={handleZoneClick}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'stash-inbox flex min-w-0 cursor-pointer flex-col gap-3 rounded-xl border-2 border-dashed border-foreground/35 bg-card/40 p-3 @md:flex-row @md:items-center',
          invalid && 'border-destructive/60',
        )}
      >
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            role="img"
            aria-label={copy.characters.editor.avatarCurrent}
            className="relative flex size-14 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-paper shadow-ink"
          >
            <PersonaAvatar persona={previewPersona} size="lg" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
              {avatar
                ? copy.characters.editor.avatarSetNote
                : copy.characters.editor.avatarUsesEmoji}
            </p>
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.characters.editor.avatarDropHint}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 @md:ml-auto">
          <input
            ref={fileRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-2 border-foreground/50 bg-paper px-3 whitespace-normal"
            onClick={() => fileRef.current?.click()}
          >
            <ImagePlusIcon data-icon="inline-start" aria-hidden="true" />
            {avatar
              ? copy.characters.editor.avatarReplace
              : copy.characters.editor.avatarUpload}
          </Button>
          {avatar ? (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11 px-3 whitespace-normal"
              onClick={onRemoveAvatar}
            >
              <XIcon data-icon="inline-start" aria-hidden="true" />
              {copy.characters.editor.avatarRemove}
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <p
          id={presetsLabelId}
          className="font-hand text-xs leading-snug font-bold text-muted-foreground"
        >
          {copy.characters.editor.avatarPresetsLabel}
        </p>
        <div
          role="group"
          aria-labelledby={presetsLabelId}
          data-slot="editor-avatar-presets"
          className="grid min-w-0 grid-cols-4 gap-2 @md:grid-cols-8"
        >
          {PERSONA_AVATAR_PRESETS.map((src, index) => {
            const selected = avatar === src
            const buddy = pixelCharacterIdFromAvatar(src)
            const label = buddy
              ? copy.characters.editor.avatarPresetBuddyAria.replace(
                  '{name}',
                  copy.pixelBuddies.names[buddy],
                )
              : copy.characters.editor.avatarPresetAria.replace(
                  '{n}',
                  String(index + 1),
                )
            return (
              <Button
                key={src}
                type="button"
                variant={selected ? 'tab' : 'outline'}
                className={cn(
                  'relative h-12 w-full min-w-0 rounded-xl px-0 py-0',
                  selected
                    ? 'ring-2 ring-primary ring-offset-2 ring-offset-paper'
                    : 'border-2 border-foreground/25 bg-paper hover:border-foreground/50',
                )}
                aria-label={label}
                title={label}
                aria-pressed={selected}
                onClick={() => onPickAvatar(selected ? undefined : src)}
              >
                {buddy ? (
                  <PixelBuddy
                    body={buddy}
                    size={44}
                    track={false}
                    decorative
                    className="pointer-events-none"
                  />
                ) : (
                  <img
                    src={src}
                    alt=""
                    width={36}
                    height={36}
                    className="size-9 object-contain"
                  />
                )}
                {selected ? (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0.5 right-0.5 flex size-4 items-center justify-center rounded-full border border-foreground/40 bg-hl-3 text-hl-ink"
                  >
                    <CheckIcon className="size-2.5" />
                  </span>
                ) : null}
              </Button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
