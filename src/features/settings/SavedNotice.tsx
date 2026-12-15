// SavedNotice.tsx — instant-save feedback for Settings (docs/design-system.md §7):
// a tiny "Saved ✓" tick that appears for a moment after any control changes.
// `SavedNoticeProvider` holds the shared timer; sections call `useSavedFlash()`
// after persisting a change and the route renders `<SavedIndicator />` in the
// PageShell header so the tick never shifts layout.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { duration, ease } from '@/lib/motion'

export const SAVED_VISIBLE_MS = 1800

type SavedNoticeValue = {
  saved: boolean
  flash: () => void
}

const SavedNoticeContext = createContext<SavedNoticeValue | null>(null)

const noop = () => {}

export function SavedNoticeProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(false)
  const timer = useRef<number | null>(null)

  const flash = useCallback(() => {
    setSaved(true)
    if (timer.current !== null) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      setSaved(false)
      timer.current = null
    }, SAVED_VISIBLE_MS)
  }, [])

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const value = useMemo(() => ({ saved, flash }), [saved, flash])
  return <SavedNoticeContext.Provider value={value}>{children}</SavedNoticeContext.Provider>
}

/** The provider's current state; used by the settings route header. */
export function useSavedNotice(): SavedNoticeValue {
  const context = useContext(SavedNoticeContext)
  return context ?? { saved: false, flash: noop }
}

/** Flash the "Saved ✓" tick after a section persists a change. */
export function useSavedFlash(): () => void {
  const context = useContext(SavedNoticeContext)
  return context?.flash ?? noop
}

export type SavedIndicatorProps = {
  visible: boolean
  className?: string
}

/** Tiny fading tick with a polite live region; reserves its own space. */
export function SavedIndicator({ visible, className }: SavedIndicatorProps) {
  return (
    <span
      data-slot="saved-indicator"
      data-visible={visible ? 'true' : 'false'}
      role="status"
      aria-live="polite"
      className={cn(
        'inline-flex h-6 min-w-16 shrink-0 items-center justify-end',
        className,
      )}
    >
      <AnimatePresence initial={false}>
        {visible ? (
          <motion.span
            key="saved"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: duration.fast, ease: ease.out }}
            className="font-hand text-sm leading-none font-bold text-success"
          >
            {copy.common.saved}
          </motion.span>
        ) : null}
      </AnimatePresence>
    </span>
  )
}
