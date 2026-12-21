// src/features/chat/MasteryCue.tsx, live mastery cue under the latest assistant
// reply (Task 4.7, design-system §3). Read-only: watches existing concept rows
// with the same live query as ProgressRoute and shows a highlighter pill when a
// tracked concept's status changes while that reply is on screen. It never
// writes to Dexie and never shows on thread load.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { FocusEvent, ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { Link } from 'react-router'
import { TrendingUpIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { resolveQuizConcept } from '@/features/quiz/concept-match'
import { duration, ease, useMotionPrefs } from '@/lib/motion'
import { db, useLive } from '@/lib/db'
import type { ConceptRecord } from '@/lib/repos/concepts'
import { normalizeConceptName } from '@/lib/repos/concepts'

const HIDE_AFTER_MS = 6_000
const ANNOUNCE_DELAY_MS = 60
const STATUS_CLASS: Record<ConceptRecord['status'], string> = {
  shaky: 'bg-hl-2 text-hl-ink',
  learning: 'bg-hl-1 text-hl-ink',
  solid: 'bg-hl-3 text-hl-ink',
}

type CueData = {
  key: string
  concept: string
  status: ConceptRecord['status']
  /** Live watcher scope (normalised concept names) so stale cues never leak. */
  scope?: string
}

type WatchedConcept = {
  concept: string
  status?: ConceptRecord['status']
  updatedAt: number
}

type ConceptsSnapshot = {
  loaded: boolean
  concepts: ConceptRecord[]
}

const EMPTY_SNAPSHOT: ConceptsSnapshot = { loaded: false, concepts: [] }

export type MasteryCuePreviewData = {
  concept: string
  status: ConceptRecord['status']
  /** Default true; set false to replay the entrance. */
  visible?: boolean
  /** Default false; set true to exercise the ~6 s auto-fade. */
  autoHide?: boolean
}

export type MasteryCueProps = {
  /**
   * Exact concept names associated with the latest assistant reply, resolved
   * like the feedback handler does (`data-concept`, transcript fallback or
   * thread memory). Empty names hide the cue entirely.
   */
  conceptNames?: readonly string[]
  /** False when gamification is off or the reply is no longer the live latest. */
  enabled?: boolean
  /** Kitchen sink only: skip live reads and force a cue pill. */
  preview?: MasteryCuePreviewData
  hideAfterMs?: number
  className?: string
}

function formatCueLabel(concept: string, status: ConceptRecord['status']): string {
  return copy.chat.masteryCue.label
    .replace('{concept}', concept)
    .replace('{status}', copy.progress.masteryStatus[status])
}

function formatCueAria(concept: string, status: ConceptRecord['status']): string {
  return copy.chat.masteryCue.aria.replace(
    '{label}',
    formatCueLabel(concept, status),
  )
}

function namesSignature(names: readonly string[]): string {
  return names
    .map((name) => normalizeConceptName(name))
    .filter((name) => name.length > 0)
    .join('|')
}

/**
 * Matches the live concept rows to the reply's exact concept names. Direct
 * normalised matches win; `resolveQuizConcept` resolves a suffixed quiz
 * concept back to its focus concept the same way quiz completion does.
 */
function resolveWatchedConcepts(
  concepts: readonly ConceptRecord[],
  conceptNames: readonly string[],
): Map<string, WatchedConcept> {
  const byId = new Map<string, ConceptRecord>()
  for (const concept of concepts) byId.set(concept.id, concept)
  const liveNames = concepts.map((concept) => concept.name)
  const watched = new Map<string, WatchedConcept>()
  for (const rawName of conceptNames) {
    const key = normalizeConceptName(rawName)
    if (!key || watched.has(key)) continue
    const resolved = resolveQuizConcept(rawName, liveNames)
    const record =
      byId.get(normalizeConceptName(resolved)) ?? byId.get(key) ?? undefined
    if (record) {
      watched.set(key, {
        concept: record.name,
        status: record.status,
        updatedAt: record.updatedAt,
      })
      continue
    }
    watched.set(key, {
      concept: resolved || rawName.trim(),
      status: undefined,
      updatedAt: 0,
    })
  }
  return watched
}

function pickStatusChange(
  previous: ReadonlyMap<string, WatchedConcept>,
  current: ReadonlyMap<string, WatchedConcept>,
): (WatchedConcept & { key: string; status: ConceptRecord['status'] }) | null {
  const changes: Array<
    WatchedConcept & { key: string; status: ConceptRecord['status'] }
  > = []
  for (const [key, next] of current) {
    if (!next.status) continue
    const before = previous.get(key)?.status
    if (before === next.status) continue
    // A brand-new row at score 0 (shaky) is just initial tracking, not a
    // mastery move; got-it and quiz arrivals at learning/solid still count.
    if (before === undefined && next.status === 'shaky') continue
    changes.push({ ...next, key, status: next.status })
  }
  if (changes.length === 0) return null
  changes.sort((a, b) => b.updatedAt - a.updatedAt)
  return changes[0] ?? null
}

const subscribeDocumentVisible = (onChange: () => void): (() => void) => {
  if (typeof document === 'undefined') return () => {}
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

const getDocumentVisible = (): boolean =>
  typeof document === 'undefined' || document.visibilityState === 'visible'

/** Sync tab-visibility read so a hidden chat tab never fades the cue unseen. */
function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribeDocumentVisible, getDocumentVisible, () => true)
}

/** Same live query pattern as ProgressRoute, with an initial-load guard. */
function useConceptsSnapshot(): ConceptsSnapshot {
  return useLive<ConceptsSnapshot>(
    async () => ({ loaded: true, concepts: await db.concepts.toArray() }),
    [],
    EMPTY_SNAPSHOT,
  )
}

const riseVariants: Variants = {
  hidden: { opacity: 0, y: 4 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: {
    opacity: 0,
    y: 2,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

const fadeVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: {
    opacity: 0,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

function MasteryCuePill({
  concept,
  status,
  className,
}: {
  concept: string
  status: ConceptRecord['status']
  className?: string
}) {
  const statusLabel = copy.progress.masteryStatus[status]
  return (
    <Link
      to="/progress"
      data-slot="mastery-cue"
      data-concept-status={status}
      aria-label={formatCueAria(concept, status)}
      title={copy.chat.masteryCue.linkTitle}
      className="group relative inline-flex min-h-8 max-w-full min-w-0 items-center rounded-full outline-none after:absolute after:-inset-1.5 after:content-[''] pointer-fine:after:hidden"
    >
      <span
        className={cn(
          'inline-flex min-h-8 max-w-full min-w-0 items-center gap-1.5 rounded-full border-2 border-foreground/70 px-2.5 py-0.5 font-hand text-xs font-bold shadow-ink transition-shadow outline-none group-focus-visible:ring-3 group-focus-visible:ring-ring group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-background pointer-fine:hover:shadow-none',
          STATUS_CLASS[status],
          className,
        )}
      >
        <TrendingUpIcon aria-hidden="true" className="size-3.5 shrink-0" />
        <span className="shrink-0">{copy.chat.masteryCue.prefix}</span>{' '}
        <span className="min-w-0 truncate" title={concept}>
          {concept}
        </span>{' '}
        <span className="shrink-0">
          {copy.chat.masteryCue.statusSuffix.replace('{status}', statusLabel)}
        </span>
      </span>
    </Link>
  )
}

type MasteryCueSlotProps = {
  cue: CueData | null
  reserve: boolean
  autoHide?: boolean
  hideAfterMs?: number
  onAutoHide?: () => void
  announce?: boolean
  className?: string
}

function MasteryCueSlot({
  cue,
  reserve,
  autoHide = true,
  hideAfterMs = HIDE_AFTER_MS,
  onAutoHide,
  announce = true,
  className,
}: MasteryCueSlotProps) {
  const { reduced } = useMotionPrefs()
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const documentVisible = useDocumentVisible()
  const cueKey = cue?.key ?? null
  const cueConcept = cue?.concept ?? ''
  const cueStatus = cue?.status ?? null
  const paused = hovered || focused || !documentVisible

  // Pause the ~6 s auto-fade while hovered, focused or hidden. Returning to
  // the tab restarts the full 6 s, so a quiz finished in the exam tab is seen.
  useEffect(() => {
    if (cueKey === null || !autoHide || paused || !onAutoHide) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState === 'hidden') return
      onAutoHide()
    }, hideAfterMs)
    return () => window.clearTimeout(timer)
  }, [cueKey, autoHide, paused, hideAfterMs, onAutoHide])

  // One persistent polite announcement per status change, never per render.
  useEffect(() => {
    if (!announce || cueKey === null || cueStatus === null) return
    const text = formatCueAria(cueConcept, cueStatus)
    const clearTimer = window.setTimeout(() => setAnnouncement(''), 0)
    const announceTimer = window.setTimeout(
      () => setAnnouncement(text),
      ANNOUNCE_DELAY_MS,
    )
    return () => {
      window.clearTimeout(clearTimer)
      window.clearTimeout(announceTimer)
    }
  }, [announce, cueKey, cueConcept, cueStatus])

  const handleBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return
    }
    setFocused(false)
  }

  const variants = reduced ? fadeVariants : riseVariants

  return (
    <div
      data-slot="mastery-cue-slot"
      data-active={cueKey !== null ? 'true' : undefined}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
          setHovered(true)
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse' || event.pointerType === 'pen') {
          setHovered(false)
        }
      }}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={handleBlur}
      className={cn('flex min-w-0 items-center', reserve && 'min-h-8', className)}
    >
      {announce ? (
        <span
          data-slot="mastery-cue-status"
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="sr-only"
        >
          {announcement}
        </span>
      ) : null}
      <AnimatePresence>
        {cue !== null && cueStatus !== null ? (
          <motion.div
            key={cue.key}
            data-slot="mastery-cue-motion"
            variants={variants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="min-w-0 max-w-full"
          >
            <MasteryCuePill concept={cue.concept} status={cueStatus} />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

function LiveMasteryCue({
  conceptNames,
  enabled,
  hideAfterMs = HIDE_AFTER_MS,
  className,
}: {
  conceptNames: readonly string[]
  enabled: boolean
  hideAfterMs?: number
  className?: string
}) {
  const snapshot = useConceptsSnapshot()
  const namesKey = namesSignature(conceptNames)
  const watched = resolveWatchedConcepts(snapshot.concepts, conceptNames)
  const hasMatch = Array.from(watched.values()).some(
    (entry) => entry.status !== undefined,
  )
  const previousRef = useRef<Map<string, WatchedConcept> | null>(null)
  const seededKeyRef = useRef<string | null>(null)
  const [cue, setCue] = useState<CueData | null>(null)
  const dismiss = useCallback(() => setCue(null), [])

  useEffect(() => {
    if (!snapshot.loaded) return
    const current = resolveWatchedConcepts(snapshot.concepts, conceptNames)
    const previous = previousRef.current
    const keyChanged = seededKeyRef.current !== namesKey
    if (previous === null || keyChanged) {
      previousRef.current = current
      seededKeyRef.current = namesKey
      return
    }
    const change = pickStatusChange(previous, current)
    previousRef.current = current
    if (!enabled || !change) return
    setCue({
      key: `${change.key}:${change.status}:${Date.now()}`,
      concept: change.concept,
      status: change.status,
      scope: namesKey,
    })
  }, [snapshot.loaded, snapshot.concepts, conceptNames, namesKey, enabled])

  if (!enabled || namesKey.length === 0 || !hasMatch) return null
  const visibleCue = cue !== null && cue.scope === namesKey ? cue : null

  return (
    <MasteryCueSlot
      cue={visibleCue}
      reserve
      hideAfterMs={hideAfterMs}
      onAutoHide={dismiss}
      className={className}
    />
  )
}

function PreviewMasteryCue({
  preview,
  hideAfterMs = HIDE_AFTER_MS,
  className,
}: {
  preview: MasteryCuePreviewData
  hideAfterMs?: number
  className?: string
}) {
  const [hidden, setHidden] = useState(false)
  const dismiss = useCallback(() => setHidden(true), [])
  const visible = preview.visible ?? true
  const cue: CueData | null =
    visible && !hidden
      ? {
          key: `preview:${preview.concept}:${preview.status}`,
          concept: preview.concept,
          status: preview.status,
        }
      : null
  return (
    <MasteryCueSlot
      cue={cue}
      reserve
      autoHide={preview.autoHide ?? false}
      hideAfterMs={hideAfterMs}
      onAutoHide={dismiss}
      announce={false}
      className={className}
    />
  )
}

/** Highlighter pill under the reply stamps when a tracked concept moves. */
export function MasteryCue({
  conceptNames = [],
  enabled = true,
  preview,
  hideAfterMs = HIDE_AFTER_MS,
  className,
}: MasteryCueProps): ReactNode {
  if (preview) {
    return (
      <PreviewMasteryCue
        preview={preview}
        hideAfterMs={hideAfterMs}
        className={className}
      />
    )
  }
  return (
    <LiveMasteryCue
      conceptNames={conceptNames}
      enabled={enabled}
      hideAfterMs={hideAfterMs}
      className={className}
    />
  )
}
