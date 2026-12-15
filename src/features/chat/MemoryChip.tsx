// src/features/chat/MemoryChip.tsx, transparent long-term memory chip under an
// assistant reply (docs/ai-engineering §6.3, design-system §3 "Memory saved",
// Review Focus 7). Every save shows immediately as "🧠 Yaad rakh liya: …" with
// *Bhool ja*; updates/removes get a quiet summary line. The applied result is
// persisted in the assistant turn's `data-memoryChip` part so the chip (and
// undo) survives a reload; rows whose memory was deleted elsewhere hide too.
import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { stripEmDashes } from '@shared/text'
import type { AppliedMemoryOps, MemoryItem } from '@shared/types'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import { forgetMemory, hasMemoryChanges } from '@/features/memory/apply-ops'
import { db, useLive } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

/** Signature moment: the chip slides up + fades, then auto-collapses after 4 s. */
const COLLAPSE_AFTER_MS = 4_000
const STAGGER_S = 0.04
const MAX_STAGGER_ITEMS = 6

type ChipEntry = {
  key: string
  kind: 'added' | 'updated' | 'removed'
  label: string
  memory?: MemoryItem
}

export type MemoryChipProps = {
  result: AppliedMemoryOps
  /** Called after a single memory was forgotten so the owner persists the chip. */
  onForgotten?: (memoryId: string) => void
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

/** Memory saved chip: saved rows + *Bhool ja*, update/remove summaries. */
export function MemoryChip({
  result,
  onForgotten,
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

  const entries = useMemo(
    () => buildEntries(result, forgotten, liveIds),
    [result, forgotten, liveIds],
  )
  const hasEntries = entries.length > 0

  useEffect(() => {
    if (!hasEntries) return
    const timer = window.setTimeout(() => setCollapsed(true), COLLAPSE_AFTER_MS)
    return () => window.clearTimeout(timer)
  }, [hasEntries, result])

  if (!hasMemoryChanges(result) || !hasEntries) return null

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

  return (
    <motion.div
      data-slot="memory-chip"
      role="group"
      aria-label={copy.memory.chipAria}
      initial={reduced ? false : 'hidden'}
      animate="visible"
      className={cn('flex min-w-0 flex-col items-start gap-1.5', className)}
    >
      <AnimatePresence initial={false}>
        {entries.map((entry, index) => {
          const memory = entry.kind === 'added' ? entry.memory : undefined
          return (
            <motion.div
              key={entry.key}
              layout
              custom={index}
              variants={entryVariants}
              exit={reduced ? undefined : 'exit'}
              className={cn(
                'flex min-w-0 max-w-full items-center gap-1 rounded-md border-2 border-foreground/70 bg-hl-1 px-2 py-0.5 font-hand text-sm font-bold text-hl-ink',
                entry.kind !== 'added' && 'bg-hl-1/70',
              )}
            >
              <button
                type="button"
                aria-expanded={!collapsed}
                onClick={() => setCollapsed((value) => !value)}
                className="flex min-h-11 min-w-0 flex-1 items-center rounded-sm px-1 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    'block min-w-0 wrap-break-word [overflow-wrap:anywhere]',
                    collapsed && 'truncate',
                  )}
                >
                  {entry.label}
                </span>
              </button>
              {memory ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="min-h-11 shrink-0 px-2 font-hand text-sm font-bold text-hl-ink underline decoration-2 underline-offset-2 hover:bg-foreground/10 hover:text-hl-ink"
                  aria-label={copy.memory.undoAria.replace('{text}', memory.text)}
                  disabled={pendingIds.has(memory.id)}
                  onClick={() => {
                    void handleForget(memory)
                  }}
                >
                  {copy.memory.undo}
                </Button>
              ) : null}
            </motion.div>
          )
        })}
      </AnimatePresence>
    </motion.div>
  )
}
