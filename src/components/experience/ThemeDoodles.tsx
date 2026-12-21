import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { cn } from 'cn'
import { THEMES } from '@/app/theme'
import type { ThemeId } from '@shared/types'

export type ThemeDoodleScene = 'login' | 'loading' | 'empty' | 'notFound'

export type ThemeDoodlesProps = {
  scene: ThemeDoodleScene
  className?: string
}

const FALLBACK_THEME: ThemeId = 'rough-copy'

function readDocumentTheme(): ThemeId {
  if (typeof document === 'undefined') return FALLBACK_THEME
  const value = document.documentElement.dataset.theme
  if (value && Object.hasOwn(THEMES, value)) return value as ThemeId
  return FALLBACK_THEME
}

function subscribeDocumentTheme(onChange: () => void): () => void {
  if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
    return () => {}
  }
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  return () => observer.disconnect()
}

/** Active theme from `<html data-theme>` (set by applyTheme), with no new store. */
function useDocumentTheme(): ThemeId {
  return useSyncExternalStore(subscribeDocumentTheme, readDocumentTheme, () => FALLBACK_THEME)
}

type MotifProps = { className?: string }

function DoodleSvg({
  viewBox,
  className,
  children,
}: {
  viewBox: string
  className?: string
  children: ReactNode
}) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={viewBox}
      shapeRendering="crispEdges"
      className={cn('block h-auto max-w-full', className)}
    >
      {children}
    </svg>
  )
}

/* Rough Copy: highlighter swipes and a paper clip */
function HighlighterSwipes({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 96 24" className={className}>
      <g fill="currentColor" className="text-hl-1">
        <rect x="8" y="1" width="80" height="6" />
        <rect x="4" y="3" width="88" height="2" />
      </g>
      <g fill="currentColor" className="text-hl-2">
        <rect x="14" y="9" width="72" height="6" />
        <rect x="10" y="11" width="80" height="2" />
      </g>
      <g fill="currentColor" className="text-hl-3">
        <rect x="6" y="17" width="76" height="6" />
        <rect x="2" y="19" width="84" height="2" />
      </g>
    </DoodleSvg>
  )
}

function PaperClip({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 32 48" className={className}>
      <path
        d="M10 36V8h14v30h-6V14h-5v18"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="square"
        strokeLinejoin="miter"
        className="text-muted-foreground"
      />
    </DoodleSvg>
  )
}

/* Raat 2 Baje: crescent moon, chai cup and stars */
function Moon({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-1">
        <rect x="16" y="4" width="20" height="4" />
        <rect x="12" y="8" width="16" height="4" />
        <rect x="8" y="12" width="14" height="4" />
        <rect x="4" y="16" width="14" height="8" />
        <rect x="4" y="24" width="14" height="8" />
        <rect x="8" y="32" width="14" height="4" />
        <rect x="12" y="36" width="16" height="4" />
        <rect x="16" y="40" width="20" height="4" />
      </g>
      <g fill="currentColor" className="text-hl-3">
        <rect x="30" y="10" width="4" height="4" />
        <rect x="36" y="18" width="3" height="3" />
      </g>
    </DoodleSvg>
  )
}

function ChaiCup({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-2">
        <rect x="16" y="10" width="3" height="6" />
        <rect x="22" y="6" width="3" height="8" />
        <rect x="28" y="10" width="3" height="6" />
      </g>
      <g fill="currentColor" className="text-muted-foreground">
        <rect x="10" y="20" width="26" height="4" />
        <rect x="8" y="24" width="30" height="10" />
        <rect x="12" y="34" width="22" height="4" />
        <rect x="38" y="24" width="4" height="2" />
        <rect x="42" y="26" width="2" height="6" />
        <rect x="38" y="32" width="4" height="2" />
        <rect x="6" y="40" width="34" height="3" />
      </g>
    </DoodleSvg>
  )
}

function Star({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 32 32" className={className}>
      <g fill="currentColor" className="text-hl-3">
        <rect x="14" y="2" width="4" height="28" />
        <rect x="2" y="14" width="28" height="4" />
        <rect x="10" y="10" width="12" height="12" />
      </g>
    </DoodleSvg>
  )
}

/* Chalk & Duster: chalk sticks and duster dust */
function ChalkSticks({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 64 40" className={className}>
      <g fill="currentColor" className="text-hl-1">
        <rect x="6" y="8" width="36" height="6" />
        <rect x="4" y="10" width="40" height="2" />
      </g>
      <g fill="currentColor" className="text-hl-2">
        <rect x="14" y="18" width="40" height="6" />
        <rect x="12" y="20" width="44" height="2" />
      </g>
      <g fill="currentColor" className="text-hl-3">
        <rect x="8" y="28" width="32" height="6" />
        <rect x="6" y="30" width="36" height="2" />
      </g>
    </DoodleSvg>
  )
}

function DusterDust({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-2">
        <rect x="14" y="10" width="20" height="4" />
      </g>
      <g fill="currentColor" className="text-muted-foreground">
        <rect x="12" y="14" width="28" height="6" />
        <rect x="10" y="20" width="32" height="8" />
        <rect x="14" y="28" width="24" height="4" />
      </g>
      <g fill="currentColor" className="text-hl-3">
        <rect x="4" y="34" width="4" height="4" />
        <rect x="14" y="38" width="3" height="3" />
        <rect x="26" y="34" width="4" height="4" />
        <rect x="36" y="38" width="4" height="4" />
        <rect x="20" y="30" width="2" height="2" />
        <rect x="40" y="12" width="3" height="3" />
        <rect x="6" y="18" width="2" height="2" />
      </g>
    </DoodleSvg>
  )
}

/* Bubblegum Backbencher: bubbles and a heart */
function Bubble({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-2">
        <rect x="14" y="6" width="20" height="4" />
        <rect x="8" y="10" width="8" height="4" />
        <rect x="32" y="10" width="8" height="4" />
        <rect x="4" y="14" width="6" height="16" />
        <rect x="38" y="14" width="6" height="16" />
        <rect x="8" y="30" width="8" height="4" />
        <rect x="32" y="30" width="8" height="4" />
        <rect x="14" y="34" width="20" height="4" />
      </g>
      <g fill="currentColor" className="text-hl-1">
        <rect x="12" y="12" width="6" height="4" />
        <rect x="10" y="16" width="3" height="6" />
        <rect x="38" y="6" width="5" height="5" />
        <rect x="4" y="36" width="4" height="4" />
      </g>
    </DoodleSvg>
  )
}

function Heart({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 36 36" className={className}>
      <g fill="currentColor" className="text-hl-2">
        <rect x="4" y="4" width="12" height="6" />
        <rect x="20" y="4" width="12" height="6" />
        <rect x="2" y="8" width="16" height="8" />
        <rect x="18" y="8" width="16" height="8" />
        <rect x="0" y="14" width="36" height="8" />
        <rect x="4" y="22" width="28" height="6" />
        <rect x="8" y="28" width="20" height="4" />
        <rect x="14" y="32" width="8" height="2" />
      </g>
      <g fill="currentColor" className="text-hl-1">
        <rect x="6" y="8" width="5" height="3" />
      </g>
    </DoodleSvg>
  )
}

/* Mango Lassi: mango and lassi drops */
function Mango({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-3">
        <rect x="26" y="8" width="10" height="4" />
        <rect x="34" y="6" width="6" height="3" />
        <rect x="24" y="12" width="4" height="3" />
      </g>
      <g fill="currentColor" className="text-hl-1">
        <rect x="16" y="12" width="18" height="4" />
        <rect x="10" y="16" width="30" height="8" />
        <rect x="6" y="24" width="36" height="12" />
        <rect x="10" y="36" width="30" height="4" />
        <rect x="18" y="40" width="16" height="4" />
      </g>
      <g fill="currentColor" className="text-hl-2">
        <rect x="12" y="26" width="8" height="4" />
      </g>
    </DoodleSvg>
  )
}

function LassiDrops({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 36 48" className={className}>
      <g fill="currentColor" className="text-hl-3">
        <rect x="14" y="4" width="8" height="6" />
        <rect x="10" y="10" width="16" height="8" />
        <rect x="8" y="18" width="20" height="10" />
        <rect x="12" y="28" width="12" height="6" />
      </g>
      <g fill="currentColor" className="text-hl-2">
        <rect x="4" y="20" width="4" height="6" />
        <rect x="28" y="12" width="4" height="6" />
        <rect x="26" y="34" width="4" height="4" />
      </g>
    </DoodleSvg>
  )
}

/* Diwali Dhamaka: diya and sparkles */
function Diya({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-1">
        <rect x="22" y="2" width="4" height="4" />
        <rect x="18" y="6" width="12" height="6" />
        <rect x="20" y="12" width="8" height="6" />
      </g>
      <g fill="currentColor" className="text-hl-3">
        <rect x="8" y="24" width="4" height="4" />
        <rect x="36" y="24" width="4" height="4" />
        <rect x="14" y="34" width="4" height="4" />
        <rect x="30" y="34" width="4" height="4" />
      </g>
      <g fill="currentColor" className="text-hl-2">
        <rect x="8" y="22" width="32" height="4" />
        <rect x="10" y="26" width="28" height="6" />
        <rect x="14" y="32" width="20" height="4" />
        <rect x="20" y="36" width="8" height="4" />
      </g>
    </DoodleSvg>
  )
}

function Sparkles({ className }: MotifProps) {
  return (
    <DoodleSvg viewBox="0 0 48 48" className={className}>
      <g fill="currentColor" className="text-hl-3">
        <rect x="20" y="6" width="8" height="32" />
        <rect x="8" y="18" width="32" height="8" />
        <rect x="16" y="14" width="16" height="16" />
      </g>
      <g fill="currentColor" className="text-hl-1">
        <rect x="6" y="4" width="4" height="4" />
        <rect x="38" y="36" width="4" height="4" />
        <rect x="40" y="6" width="3" height="3" />
        <rect x="4" y="38" width="3" height="3" />
      </g>
    </DoodleSvg>
  )
}

type MotifComponent = (props: MotifProps) => ReactNode

type ThemeMotifSet = {
  lead: MotifComponent
  accent: MotifComponent
  extra: MotifComponent
}

const THEME_MOTIFS: Record<ThemeId, ThemeMotifSet> = {
  'rough-copy': { lead: HighlighterSwipes, accent: PaperClip, extra: HighlighterSwipes },
  'raat-2-baje': { lead: Moon, accent: ChaiCup, extra: Star },
  'chalk-duster': { lead: ChalkSticks, accent: DusterDust, extra: DusterDust },
  bubblegum: { lead: Bubble, accent: Heart, extra: Bubble },
  'mango-lassi': { lead: Mango, accent: LassiDrops, extra: LassiDrops },
  'diwali-dhamaka': { lead: Diya, accent: Sparkles, extra: Sparkles },
}

type MotifRole = keyof ThemeMotifSet

type DoodlePlacement = {
  role: MotifRole
  className: string
}

const SCENE_LAYOUTS: Record<ThemeDoodleScene, readonly DoodlePlacement[]> = {
  login: [
    { role: 'lead', className: 'absolute top-4 left-3 w-24 -rotate-6 sm:top-6 sm:left-6 sm:w-32' },
    {
      role: 'accent',
      className: 'absolute top-20 right-4 w-10 rotate-12 sm:top-24 sm:right-10 sm:w-14',
    },
    {
      role: 'extra',
      className: 'absolute bottom-24 left-4 w-12 -rotate-12 sm:bottom-28 sm:left-10 sm:w-16',
    },
    {
      role: 'lead',
      className: 'absolute right-3 bottom-5 w-20 rotate-3 sm:right-8 sm:bottom-8 sm:w-28',
    },
    {
      role: 'accent',
      className: 'absolute top-1/2 left-2 hidden w-10 rotate-6 opacity-80 md:block',
    },
    {
      role: 'lead',
      className: 'absolute top-1/2 right-2 hidden w-20 -rotate-3 opacity-80 lg:block',
    },
  ],
  loading: [
    { role: 'lead', className: 'absolute top-4 left-4 w-20 -rotate-6 sm:w-24' },
    {
      role: 'extra',
      className: 'absolute top-6 right-5 w-9 rotate-12 sm:top-8 sm:right-8 sm:w-12',
    },
    {
      role: 'accent',
      className: 'absolute bottom-6 left-5 w-9 -rotate-12 sm:bottom-8 sm:left-8 sm:w-12',
    },
    {
      role: 'lead',
      className: 'absolute right-4 bottom-4 w-16 rotate-3 sm:right-8 sm:bottom-6 sm:w-20',
    },
  ],
  empty: [
    { role: 'accent', className: 'absolute top-2 right-3 w-8 rotate-12 sm:right-5 sm:w-10' },
    { role: 'extra', className: 'absolute bottom-2 left-3 w-7 -rotate-12 sm:left-5 sm:w-9' },
    { role: 'lead', className: 'absolute right-2 bottom-2 hidden w-14 rotate-3 sm:block' },
  ],
  notFound: [
    {
      role: 'lead',
      className: 'absolute top-4 left-4 w-20 -rotate-6 sm:top-8 sm:left-10 sm:w-28',
    },
    {
      role: 'accent',
      className: 'absolute top-6 right-4 w-9 rotate-12 sm:top-10 sm:right-10 sm:w-12',
    },
    {
      role: 'extra',
      className: 'absolute bottom-6 left-4 w-8 -rotate-12 sm:bottom-10 sm:left-10 sm:w-10',
    },
    {
      role: 'lead',
      className: 'absolute right-4 bottom-4 w-16 rotate-3 sm:right-10 sm:bottom-8 sm:w-24',
    },
  ],
}

/**
 * Static inline pixel motifs for the active theme (docs/design-system.md §7).
 * Decorative only: aria-hidden, token colours, no animation or network. Place
 * with `className` (e.g. `absolute inset-0` behind a card); `<html data-theme>`
 * changes swap the motif set through a MutationObserver.
 */
export function ThemeDoodles({ scene, className }: ThemeDoodlesProps): ReactNode {
  const theme = useDocumentTheme()
  const motifs = THEME_MOTIFS[theme]
  const placements = SCENE_LAYOUTS[scene]

  return (
    <div
      aria-hidden="true"
      data-slot="theme-doodles"
      data-scene={scene}
      data-doodle-theme={theme}
      className={cn('pointer-events-none relative overflow-hidden select-none', className)}
    >
      {placements.map((placement, index) => {
        const Motif = motifs[placement.role]
        return (
          <Motif
            key={`${theme}-${scene}-${placement.role}-${index}`}
            className={placement.className}
          />
        )
      })}
    </div>
  )
}
