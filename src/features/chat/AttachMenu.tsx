// src/features/chat/AttachMenu.tsx — attach (+) DropdownMenu. Lazy-loaded
// after first paint so Base UI menu code stays out of the first chat paint.
import type { ReactNode } from 'react'
import {
  CameraIcon,
  FileTextIcon,
  ImageIcon,
  LibraryBigIcon,
  PlusIcon,
} from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { InputGroupButton } from '@/components/ui/input-group'
import { copy } from '@/copy'

export type AttachKey = 'photo' | 'gallery' | 'document' | 'stash'

const ATTACH_ITEMS: readonly {
  key: AttachKey
  label: string
  icon: ReactNode
  stub: boolean
}[] = [
  { key: 'photo', label: copy.composer.attach.photo, icon: <CameraIcon aria-hidden="true" />, stub: false },
  { key: 'gallery', label: copy.composer.attach.gallery, icon: <ImageIcon aria-hidden="true" />, stub: false },
  { key: 'document', label: copy.composer.attach.document, icon: <FileTextIcon aria-hidden="true" />, stub: false },
  { key: 'stash', label: copy.composer.attach.stash, icon: <LibraryBigIcon aria-hidden="true" />, stub: false },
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
      <DropdownMenuContent align="start" side="top" className="min-w-52">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{copy.composer.attach.menuLabel}</DropdownMenuLabel>
          {ATTACH_ITEMS.map((item) => (
            <DropdownMenuItem
              key={item.key}
              className="min-h-11 gap-2"
              onClick={() => onPick(item.key)}
            >
              {item.icon}
              <span className="min-w-0">{item.label}</span>
              {item.stub ? (
                <DropdownMenuShortcut>{copy.composer.attach.soonTag}</DropdownMenuShortcut>
              ) : null}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export default AttachMenu
