import { useSyncExternalStore } from 'react'
import type { Variants } from 'motion/react'
import { AnimatePresence, motion } from 'motion/react'
import { WifiOffIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy, pickLine } from '@/copy'
import { duration, ease, presets, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'

export type OfflineNoticeProps = {
  /** Preview override for /dev/kitchen-sink; when omitted, live browser connectivity is used. */
  offline?: boolean
  /** Preview-only line override; the live notice always picks from `copy.status.offline.pool`. */
  line?: string
  className?: string
}

const subscribeOnline = (onChange: () => void): (() => void) => {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)
  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const getOnlineSnapshot = (): boolean =>
  typeof navigator === 'undefined' ? true : navigator.onLine

const getOnlineServerSnapshot = (): boolean => true

/** Reduced motion: fade only, no slide (docs/design-system.md §3). */
const FADE_VARIANTS = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: duration.fast, ease: ease.out } },
  exit: { opacity: 0, transition: { duration: duration.instant, ease: ease.out } },
} as const satisfies Variants

/**
 * Shell-only offline strip (docs/design-system.md §4/§7): a compact in-flow
 * sticky paper strip at the top of the app content column, right below
 * `AppFrame`'s safe-area padding so it never covers headers. It listens to
 * `online`/`offline` plus `navigator.onLine`, hides when online, and lives
 * inside a persistent polite `role="status"` region so an offline transition
 * is announced once. Mounted only by `AppFrame` (never on landing or auth).
 */
export function OfflineNotice({ offline: forcedOffline, line, className }: OfflineNoticeProps) {
  const online = useSyncExternalStore(subscribeOnline, getOnlineSnapshot, getOnlineServerSnapshot)
  const { reduced } = useMotionPrefs()
  // Subscribing to the tone re-picks the line when Seedha/Masti flips while the strip is visible.
  const copyTone = useSettings((state) => state.copyTone)
  const offline = forcedOffline ?? !online
  const message =
    line ??
    (copyTone === 'seedha'
      ? (copy.status.offline.pool[0] ?? '')
      : pickLine(copy.status.offline.pool, 'offline'))

  return (
    <div
      data-slot="offline-notice"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn('@container shrink-0', className)}
    >
      <AnimatePresence initial={false}>
        {offline ? (
          <motion.div
            key="offline"
            data-state="offline"
            variants={reduced ? FADE_VARIANTS : presets.enterUp}
            initial="hidden"
            animate="visible"
            exit="exit"
            className="flex min-w-0 items-start gap-2 border-b border-warning bg-sticky px-3 py-2 text-foreground @md:items-center @md:px-4"
          >
            <WifiOffIcon
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-warning @md:mt-0"
            />
            <p className="min-w-0 text-xs leading-snug wrap-break-word @md:text-sm">{message}</p>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
