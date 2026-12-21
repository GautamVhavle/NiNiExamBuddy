// src/features/chat/AttachMenu.tsx, attach (+) DropdownMenu. Lazy-loaded
// after first paint so Base UI menu code stays out of the first chat paint.
import type { ReactNode } from 'react'
import {
  CameraIcon,
  FileTextIcon,
  ImagesIcon,
  LibraryBigIcon,
  PlusIcon,
} from 'lucide-react'
import { cn } from 'cn'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { copy } from '@/copy'

export type AttachKey = 'photo' | 'gallery' | 'document' | 'stash'

const GROUP_LABEL =
  'font-hand text-sm leading-tight font-bold tracking-wide text-muted-foreground'

const TILE_BASE =
  'mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg border border-foreground/20'

const ATTACH_ITEMS: readonly {
  key: AttachKey
  label: string
  hint: string
  icon: ReactNode
  tone: string
}[] = [
  {
    key: 'photo',
    label: copy.composer.attach.photo,
    hint: copy.composer.attach.photoHint,
    icon: <CameraIcon aria-hidden="true" />,
    tone: 'bg-hl-1 text-hl-ink',
  },
  {
    key: 'gallery',
    label: copy.composer.attach.gallery,
    hint: copy.composer.attach.galleryHint,
    icon: <ImagesIcon aria-hidden="true" />,
    tone: 'bg-hl-2 text-hl-ink',
  },
  {
    key: 'document',
    label: copy.composer.attach.document,
    hint: copy.composer.attach.documentHint,
    icon: <FileTextIcon aria-hidden="true" />,
    tone: 'bg-hl-3 text-hl-ink',
  },
  {
    key: 'stash',
    label: copy.composer.attach.stash,
    hint: copy.composer.attach.stashHint,
    icon: <LibraryBigIcon aria-hidden="true" />,
    tone: 'bg-sticky text-foreground',
  },
]

export type AttachMenuProps = {
  disabled?: boolean
  onPick: (key: AttachKey) => void
}

export function AttachMenu({ disabled = false, onPick }: AttachMenuProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <InputGroupButton
            size="icon-sm"
            variant="outline"
            className="size-11 shrink-0 rounded-full"
            aria-label={copy.composer.attach.label}
            disabled={disabled}
          />
        }
      >
        <PlusIcon aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        className="max-h-[min(24rem,var(--available-height,24rem))] w-72 max-w-[calc(100vw-1rem)]"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className={GROUP_LABEL}>
            {copy.composer.attach.menuLabel}
          </DropdownMenuLabel>
          {ATTACH_ITEMS.map((item) => (
            <DropdownMenuItem
              key={item.key}
              className="min-h-11 items-start gap-2.5 rounded-lg px-1.5 py-2"
              onClick={() => onPick(item.key)}
            >
              <span aria-hidden="true" className={cn(TILE_BASE, item.tone)}>
                {item.icon}
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="min-w-0 truncate font-medium">{item.label}</span>
                <span className="min-w-0 font-hand text-xs leading-snug font-normal text-muted-foreground wrap-break-word">
                  {item.hint}
                </span>
              </span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default AttachMenu
