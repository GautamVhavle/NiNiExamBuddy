import type { IconType } from 'react-icons'
import {
  FaAtom,
  FaBasketball,
  FaBolt,
  FaBook,
  FaBookOpen,
  FaBrain,
  FaCalculator,
  FaCamera,
  FaChartLine,
  FaCode,
  FaCompass,
  FaDna,
  FaFire,
  FaFlask,
  FaFutbol,
  FaGamepad,
  FaGlobe,
  FaGraduationCap,
  FaHeart,
  FaLanguage,
  FaLeaf,
  FaLightbulb,
  FaMicroscope,
  FaMugHot,
  FaMusic,
  FaPalette,
  FaPenNib,
  FaPencil,
  FaRocket,
  FaRulerCombined,
  FaStar,
  FaTerminal,
} from 'react-icons/fa6'
import { cn } from 'cn'
import { normalizeNotebookColor, notebookAccent, notebookTint } from '@/lib/notebook-style'

export type NotebookIconEntry = {
  id: string
  Icon: IconType
}

export const NOTEBOOK_ICONS: readonly NotebookIconEntry[] = [
  { id: 'book', Icon: FaBook },
  { id: 'book-open', Icon: FaBookOpen },
  { id: 'graduation', Icon: FaGraduationCap },
  { id: 'atom', Icon: FaAtom },
  { id: 'flask', Icon: FaFlask },
  { id: 'dna', Icon: FaDna },
  { id: 'microscope', Icon: FaMicroscope },
  { id: 'calculator', Icon: FaCalculator },
  { id: 'ruler', Icon: FaRulerCombined },
  { id: 'globe', Icon: FaGlobe },
  { id: 'language', Icon: FaLanguage },
  { id: 'code', Icon: FaCode },
  { id: 'terminal', Icon: FaTerminal },
  { id: 'brain', Icon: FaBrain },
  { id: 'bulb', Icon: FaLightbulb },
  { id: 'pen-nib', Icon: FaPenNib },
  { id: 'pencil', Icon: FaPencil },
  { id: 'palette', Icon: FaPalette },
  { id: 'music', Icon: FaMusic },
  { id: 'camera', Icon: FaCamera },
  { id: 'gamepad', Icon: FaGamepad },
  { id: 'heart', Icon: FaHeart },
  { id: 'star', Icon: FaStar },
  { id: 'bolt', Icon: FaBolt },
  { id: 'leaf', Icon: FaLeaf },
  { id: 'rocket', Icon: FaRocket },
  { id: 'compass', Icon: FaCompass },
  { id: 'fire', Icon: FaFire },
  { id: 'chart', Icon: FaChartLine },
  { id: 'chai', Icon: FaMugHot },
  { id: 'basketball', Icon: FaBasketball },
  { id: 'football', Icon: FaFutbol },
] as const

export const DEFAULT_NOTEBOOK_ICON_ID = 'book'

const NOTEBOOK_ICON_MAP = new Map(NOTEBOOK_ICONS.map((entry) => [entry.id, entry.Icon]))

export function getNotebookIcon(id: string | undefined): IconType | null {
  if (!id) return null
  return NOTEBOOK_ICON_MAP.get(id) ?? null
}

export function isKnownNotebookIconId(id: unknown): id is string {
  return typeof id === 'string' && NOTEBOOK_ICON_MAP.has(id)
}

export type NotebookIconProps = {
  icon?: string | null
  emoji?: string
  colorIndex?: number
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const SIZE_CLASS: Record<NonNullable<NotebookIconProps['size']>, string> = {
  sm: 'size-7 rounded-[0.6rem] text-[0.95rem]',
  md: 'size-8 rounded-[0.7rem] text-[1.05rem]',
  lg: 'size-10 rounded-xl text-xl',
}

/** Colored folder tile: user-picked react-icons glyph, or the legacy emoji fallback. */
export function NotebookIcon({
  icon,
  emoji,
  colorIndex = 0,
  size = 'md',
  className,
}: NotebookIconProps) {
  const index = normalizeNotebookColor(colorIndex)
  const accent = notebookAccent(index)
  const Icon = getNotebookIcon(icon ?? undefined)

  return (
    <span
      data-slot="notebook-icon"
      data-color-index={index}
      className={cn(
        'flex shrink-0 items-center justify-center border text-sidebar-foreground select-none',
        SIZE_CLASS[size],
        className,
      )}
      style={{
        backgroundColor: notebookTint(index, 24),
        borderColor: `color-mix(in oklch, ${accent} 46%, var(--sidebar-border))`,
      }}
    >
      {Icon ? (
        <Icon aria-hidden="true" className="size-[0.95em] shrink-0" />
      ) : (
        <span aria-hidden="true" className="leading-none">
          {emoji || '📗'}
        </span>
      )}
    </span>
  )
}
