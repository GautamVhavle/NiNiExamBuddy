// src/features/chat/MemoryChip.tsx, transparent long-term memory chip under an
// assistant reply (docs/ai-engineering §6.3, design-system §3 "Memory saved",
// Review Focus 7). Added memories show as a small stack of pinned sticky notes
// (one per memory, max 3 visible plus "aur {n}") with *Bhool ja*; updates and
// removes keep their quiet summary rows. The applied result is persisted in
// the assistant turn's `data-memoryChip` part so the chip (and undo) survives
// a reload; rows whose memory was deleted elsewhere hide too.
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import type { FocusEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import type { AppliedMemoryOps, MemoryItem } from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { forgetMemory, hasMemoryChanges } from '@/features/memory/apply-ops'
import { db, useLive } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

/** Signature moment: notes slide up + fade, then the chip auto-collapses after 4 s. */
const COLLAPSE_AFTER_MS = 4_000
const STAGGER_S = 0.04
const MAX_STAGGER_ITEMS = 6
const MAX_VISIBLE_NOTES = 3
const LIVE_ANNOUNCE_DELAY_MS = 60

type ChipEntry = {
  key: string
  kind: 'added' | 'updated' | 'removed'
  label: string
  memory?: MemoryItem
}

type AddedChipEntry = ChipEntry & { kind: 'added'; memory: MemoryItem }

export type MemoryChipProps = {
  result: AppliedMemoryOps
  /** Called after a single memory was forgotten so the owner persists the chip. */
  onForgotten?: (memoryId: string) => void
  /**
   * Play the entrance and announce added notes once. Only the newest reply
   * that landed in this session passes true; historical chips mount static.
   */
  animateIn?: boolean
  /** Kitchen sink: no IndexedDB writes; `previewUndone` ids render as undone. */
  preview?: boolean
  previewUndone?: readonly string[]
  className?: string
}

/** Stagger ≤ 40 ms per row, capped at 6 rows (docs/design-system §3 rule 5). */
const entryVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: (index: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: duration.base,
      ease: ease.out,
      delay: Math.min(index, MAX_STAGGER_ITEMS - 1) * STAGGER_S,
    },
  }),
  exit: {
    opacity: 0,
    y: 4,
    transition: { duration: duration.fast, ease: ease.out },
  },
}

/** Reduced motion: fades only, no slide or layout movement. */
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

const subscribeDocumentVisible = (onChange: () => void): (() => void) => {
  if (typeof document === 'undefined') return () => {}
  document.addEventListener('visibilitychange', onChange)
  return () => document.removeEventListener('visibilitychange', onChange)
}

const getDocumentVisible = (): boolean =>
  typeof document === 'undefined' || document.visibilityState === 'visible'

/** Sync tab-visibility read so hidden tabs never start the collapse timer. */
function useDocumentVisible(): boolean {
  return useSyncExternalStore(subscribeDocumentVisible, getDocumentVisible, () => true)
}

/**
 * Live ids of memories that still exist; `null` while loading or when storage
 * is unavailable (show the persisted chip as-is rather than flickering).
 */
function useExistingMemoryIds(): string[] | null {
  return useLive<string[] | null>(
    async () => (await db.memories.toArray()).map((memory) => memory.id),
    [],
    null,
  )
}

function buildEntries(
  result: AppliedMemoryOps,
  forgotten: ReadonlySet<string>,
  liveIds: readonly string[] | null,
): ChipEntry[] {
  const entries: ChipEntry[] = []
  for (const item of result.added) {
    if (forgotten.has(item.id)) continue
    if (liveIds !== null && !liveIds.includes(item.id)) continue
    entries.push({
      key: `added:${item.id}`,
      kind: 'added',
      label: copy.memory.saved.replace('{text}', stripEmDashes(item.text)),
      memory: item,
    })
  }
  for (const item of result.updated) {
    if (liveIds !== null && !liveIds.includes(item.id)) continue
    entries.push({
      key: `updated:${item.id}`,
      kind: 'updated',
      label: copy.memory.updated.replace('{text}', stripEmDashes(item.text)),
      memory: item,
    })
  }
  for (const item of result.removed) {
    entries.push({
      key: `removed:${item.id}:${item.text}`,
      kind: 'removed',
      label: copy.memory.removed.replace('{text}', stripEmDashes(item.text)),
    })
  }
  return entries
}

/** Memory saved chip: pinned note stack + *Bhool ja*, quiet update/remove rows. */
export function MemoryChip({
  result,
  onForgotten,
  animateIn = false,
  preview = false,
  previewUndone,
  className,
}: MemoryChipProps) {
  const { reduced } = useMotionPrefs()
  const existingIds = useExistingMemoryIds()
  const liveIds = preview ? null : existingIds
  const [forgotten, setForgotten] = useState<ReadonlySet<string>>(
    () => new Set(previewUndone ?? []),
  )
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set())
  const [collapsed, setCollapsed] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const documentVisible = useDocumentVisible()
  const [announcement, setAnnouncement] = useState('')
  const announcedRef = useRef<Set<string> | null>(null)

  const entries = useMemo(
    () => buildEntries(result, forgotten, liveIds),
    [result, forgotten, liveIds],
  )
  const addedEntries = useMemo(
    () =>
      entries.filter(
        (entry): entry is AddedChipEntry =>
          entry.kind === 'added' && entry.memory !== undefined,
      ),
    [entries],
  )
  const summaryEntries = useMemo(
    () => entries.filter((entry) => entry.kind !== 'added'),
    [entries],
  )
  const visibleNotes = addedEntries.slice(0, MAX_VISIBLE_NOTES)
  const overflowNotes = addedEntries.slice(MAX_VISIBLE_NOTES)
  const hasEntries = entries.length > 0
  const paused = hovered || focused || !documentVisible || pendingIds.size > 0

  // Pause the 4 s auto-collapse while hovered, focus-within, pending or hidden.
  // Leave/blur/visible restarts the full 4 s; a hidden tab never collapses.
  useEffect(() => {
    if (!hasEntries || collapsed || paused) return
    const timer = window.setTimeout(() => {
      if (document.visibilityState !== 'hidden') setCollapsed(true)
    }, COLLAPSE_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [hasEntries, collapsed, paused])

  // One persistent polite live region: new chips announce their added notes
  // once; historical chips seed the seen set on mount and stay silent.
  useEffect(() => {
    if (announcedRef.current === null) {
      if (!animateIn) {
        announcedRef.current = new Set(addedEntries.map((entry) => entry.key))
        return
      }
      announcedRef.current = new Set<string>()
    }
    if (addedEntries.length === 0) return
    const announced = announcedRef.current
    const fresh = addedEntries.filter((entry) => !announced.has(entry.key))
    if (fresh.length === 0) return
    const text = fresh.map((entry) => entry.label).join(' ')
    setAnnouncement('')
    const timer = window.setTimeout(() => {
      for (const entry of fresh) announced.add(entry.key)
      setAnnouncement(text)
    }, LIVE_ANNOUNCE_DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [addedEntries, animateIn])

  if (!hasMemoryChanges(result) || !hasEntries) return null

  const variants = reduced ? fadeVariants : entryVariants

  const handleForget = async (item: MemoryItem): Promise<void> => {
    if (pendingIds.has(item.id)) return
    setPendingIds((previous) => new Set(previous).add(item.id))
    let forgotten = true
    if (!preview) {
      try {
        forgotten = await forgetMemory(item.id)
      } catch {
        forgotten = false
      }
    }
    setPendingIds((previous) => {
      const next = new Set(previous)
      next.delete(item.id)
      return next
    })
    if (!forgotten) {
      toast.error(copy.memory.undoFailed)
      return
    }
    setForgotten((previous) => new Set(previous).add(item.id))
    onForgotten?.(item.id)
    toast(preview ? copy.kitchen.memoryForgotToast : copy.memory.undone)
  }

  const handleBlur = (event: FocusEvent<HTMLDivElement>): void => {
    if (
      event.relatedTarget instanceof Node &&
      event.currentTarget.contains(event.relatedTarget)
    ) {
      return
    }
    setFocused(false)
  }

  return (
    <div
      data-slot="memory-chip"
      data-animate-in={animateIn ? 'true' : undefined}
      data-collapsed={collapsed ? 'true' : undefined}
      role="group"
      aria-label={copy.memory.chipAria}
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
      className={cn('flex min-w-0 flex-col items-start gap-2', className)}
    >
      <span
        data-slot="memory-chip-status"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
      >
        {announcement}
      </span>

      <AnimatePresence>
        {visibleNotes.map((entry, index) => {
          const memory = entry.memory
          return (
            <motion.div
              key={entry.key}
              layout={!reduced}
              custom={index}
              variants={variants}
              initial={animateIn ? 'hidden' : false}
              animate="visible"
              exit="exit"
              data-slot="memory-note"
              className="relative min-w-0 max-w-full rounded-[6px] border-2 border-foreground/80 bg-sticky px-2.5 pt-2.5 pb-1.5 text-foreground shadow-ink"
            >
              <span
                aria-hidden="true"
                data-slot="memory-note-tape"
                className={cn(
                  'pointer-events-none absolute -top-2 h-3.5 w-10 max-w-[50%] rounded-[2px] border border-foreground/25 bg-hl-3/80',
                  index % 2 === 0 ? 'left-4 -rotate-2' : 'right-4 rotate-2',
                )}
              />
              <div className="flex min-w-0 items-center gap-1">
                <button
                  type="button"
                  aria-expanded={!collapsed}
                  onClick={() => setCollapsed((value) => !value)}
                  className="flex min-h-11 min-w-0 flex-1 items-center rounded-sm px-1 text-left text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring"
                >
                  <span
                    title={entry.label}
                    className={cn(
                      'block min-w-0 wrap-break-word font-hand text-sm font-bold [overflow-wrap:anywhere]',
                      collapsed && 'truncate',
                    )}
                  >
                    {entry.label}
                  </span>
                </button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 shrink-0 px-2 font-hand text-sm font-bold text-foreground underline decoration-2 underline-offset-2 hover:bg-foreground/10 hover:text-foreground"
                  aria-label={copy.memory.undoAria.replace('{text}', memory.text)}
                  disabled={pendingIds.has(memory.id)}
                  onClick={() => {
                    void handleForget(memory)
                  }}
                >
                  {copy.memory.undo}
                </Button>
              </div>
            </motion.div>
          )
        })}
      </AnimatePresence>

      {overflowNotes.length > 0 ? (
        <motion.span
          custom={visibleNotes.length}
          variants={variants}
          initial={animateIn ? 'hidden' : false}
          animate="visible"
          data-slot="memory-note-overflow"
          title={overflowNotes.map((entry) => entry.label).join(' ')}
          className="ms-3 inline-flex min-h-6 items-center rounded-md border border-foreground/50 bg-sticky px-2 font-hand text-xs font-bold text-foreground shadow-ink"
        >
          {copy.memory.more.replace('{n}', String(overflowNotes.length))}
        </motion.span>
      ) : null}

      <AnimatePresence>
        {summaryEntries.map((entry, index) => (
          <motion.div
            key={entry.key}
            layout={!reduced}
            custom={visibleNotes.length + index}
            variants={variants}
            initial={animateIn ? 'hidden' : false}
            animate="visible"
            exit="exit"
            data-slot="memory-summary"
            data-memory-kind={entry.kind}
            className="flex min-w-0 max-w-full items-center gap-1 rounded-md border-2 border-foreground/70 bg-hl-1/70 px-2 py-0.5 font-hand text-sm font-bold text-hl-ink"
          >
            <button
              type="button"
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((value) => !value)}
              className="flex min-h-11 min-w-0 flex-1 items-center rounded-sm px-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              <span
                title={entry.label}
                className={cn(
                  'block min-w-0 wrap-break-word [overflow-wrap:anywhere]',
                  collapsed && 'truncate',
                )}
              >
                {entry.label}
              </span>
            </button>
          </motion.div>
        ))}
      </AnimatePresence>

      {!collapsed ? (
        <Link
          to="/settings/memory"
          data-slot="memory-chip-link"
          aria-label={copy.memory.allLinkAria}
          className="ms-1 inline-flex min-h-11 items-center rounded-sm px-1 font-hand text-xs font-bold text-foreground underline decoration-2 underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          {copy.memory.allLink}
        </Link>
      ) : null}
    </div>
  )
}
