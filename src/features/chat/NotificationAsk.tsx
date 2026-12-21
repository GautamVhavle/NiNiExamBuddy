// One-time, dismissible in-chat ask for browser notification permission
// (docs/design-system.md §7 Chat). The actual permission prompt only runs on
// a direct user click (browser rule); eligibility, the scoped storage key,
// settings writes and the granted/denied toasts stay exactly as before.
import { useEffect, useId, useState, useSyncExternalStore } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Variants } from 'motion/react'
import { BellRingIcon, ChevronDownIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { copy, pickLine } from '@/copy'
import { duration, ease, presets, useMotionPrefs } from '@/lib/motion'
import {
  getNotificationPermission,
  notificationsSupported,
  requestNotificationPermission,
  type NotifyPermission,
} from '@/lib/notifications'
import { scopedKey } from '@/lib/user-scope'
import { useSettings } from '@/stores/settings'

const ASK_KEY = 'nini:notification-ask-v1'

function wasAsked(): boolean {
  try {
    return window.localStorage.getItem(scopedKey(ASK_KEY)) === '1'
  } catch {
    return false
  }
}

function markAsked(): void {
  try {
    window.localStorage.setItem(scopedKey(ASK_KEY), '1')
  } catch {
    // ignore
  }
}

// Short phone viewports where the ask would crowd the scroller (390 x 640):
// collapse the helper line behind "Kyun?" while keeping all buttons visible.
const COMPACT_QUERY = '(max-width: 639px) and (max-height: 680px)'

const subscribeCompact = (onChange: () => void): (() => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {}
  }
  const media = window.matchMedia(COMPACT_QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

const getCompactSnapshot = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia(COMPACT_QUERY).matches

const getCompactServerSnapshot = (): boolean => false

function useCompactAsk(): boolean {
  return useSyncExternalStore(subscribeCompact, getCompactSnapshot, getCompactServerSnapshot)
}

export type NotificationAskNoteProps = {
  /** Helper line; the live ask picks a plain-first line from `promptBody`. */
  body?: string
  /** Disables the primary action while the browser prompt is open. */
  requesting?: boolean
  /**
   * Compact collapsible row for short phone viewports (390 x 640): the
   * helper line collapses behind "Kyun?" while the buttons stay visible.
   */
  compact?: boolean
  onAllow: () => void
  onLater: () => void
  onDismiss: () => void
  className?: string
}

/**
 * Presentational desk note for the notification ask (also in the kitchen
 * sink): taped sticky slip with a bell tile, Kalam title, helper line, primary
 * "Haan, on karo", secondary "Baad mein" and a 44 px close. Below 30rem the
 * button group wraps onto its own row; never auto-focuses or loops.
 */
export function NotificationAskNote({
  body,
  requesting = false,
  compact = false,
  onAllow,
  onLater,
  onDismiss,
  className,
}: NotificationAskNoteProps) {
  const bodyId = useId()
  const [expanded, setExpanded] = useState(false)
  const showBody = !compact || expanded

  return (
    <div
      data-slot="notification-ask"
      data-compact={compact ? 'true' : undefined}
      className={cn(
        '@container relative min-w-0 rounded-[6px] border-2 border-foreground/70 bg-sticky px-3 text-foreground shadow-ink',
        compact ? 'py-1.5' : 'py-2',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 left-6 h-3 w-9 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
      />
      <div
        className={cn(
          'flex min-w-0 flex-col @min-[30rem]:flex-row @min-[30rem]:items-center @min-[30rem]:gap-3',
          compact ? 'gap-3' : 'gap-2',
        )}
      >
        <div className="relative flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-foreground/20 bg-hl-1 text-hl-ink"
          >
            <BellRingIcon className="size-4" />
          </span>
          <div
            className={cn(
              'flex min-w-0 flex-1 flex-col gap-0.5',
              compact && 'pe-20',
            )}
          >
            <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word [overflow-wrap:anywhere]">
              {copy.notifications.promptTitle}
            </p>
            <p
              id={bodyId}
              hidden={!showBody}
              className="min-w-0 text-xs leading-snug text-foreground/80 wrap-break-word [overflow-wrap:anywhere]"
            >
              {body ?? copy.notifications.promptBody[0] ?? ''}
            </p>
          </div>
          {compact ? (
            <span className="absolute top-1/2 right-0 -translate-y-1/2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-expanded={expanded}
                aria-controls={bodyId}
                aria-label={copy.notifications.promptWhyAria}
                className="min-h-11 gap-1 px-2 font-hand text-xs font-bold text-foreground/80 hover:bg-foreground/10"
                onClick={() => setExpanded((value) => !value)}
              >
                {copy.notifications.promptWhy}
                <ChevronDownIcon
                  aria-hidden="true"
                  className={cn(
                    'size-3.5 shrink-0 transition-transform duration-150 ease-out motion-reduce:transition-none',
                    expanded && 'rotate-180',
                  )}
                />
              </Button>
            </span>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 @min-[30rem]:shrink-0 @min-[30rem]:flex-nowrap">
          <Button
            type="button"
            size="sm"
            className="min-h-11 px-3"
            disabled={requesting}
            aria-busy={requesting || undefined}
            onClick={onAllow}
          >
            {copy.notifications.promptAllow}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 px-3 text-foreground hover:bg-foreground/10"
            onClick={onLater}
          >
            {copy.notifications.promptLater}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0 text-foreground hover:bg-foreground/10"
            aria-label={copy.notifications.promptDismissAria}
            onClick={onDismiss}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}

const ASK_FADE: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { duration: duration.base, ease: ease.out },
  },
  exit: {
    opacity: 0,
    transition: { duration: duration.fast, ease: ease.out },
  },
} as const satisfies Variants

export function NotificationAsk() {
  const browserNotifications = useSettings((state) => state.browserNotifications)
  const copyTone = useSettings((state) => state.copyTone)
  const setSettings = useSettings((state) => state.set)
  const { reduced } = useMotionPrefs()
  const compact = useCompactAsk()
  const [permission, setPermission] = useState<NotifyPermission>(() =>
    getNotificationPermission(),
  )
  const [hidden, setHidden] = useState<boolean>(() => {
    const current = getNotificationPermission()
    return wasAsked() || !notificationsSupported() || current !== 'default'
  })
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    const refresh = () => setPermission(getNotificationPermission())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const show = !hidden && !browserNotifications && permission === 'default'

  // The persistent polite status region below receives the note's line once
  // when it appears (re-renders and focus refreshes leave the text unchanged).
  const body =
    copyTone === 'seedha'
      ? (copy.notifications.promptBody[0] ?? '')
      : pickLine(copy.notifications.promptBody, 'notification-ask')

  const dismiss = () => {
    markAsked()
    setHidden(true)
  }

  const allow = () => {
    if (requesting) return
    setRequesting(true)
    void requestNotificationPermission()
      .then((next) => {
        setPermission(next)
        markAsked()
        setHidden(true)
        if (next === 'granted') {
          setSettings({ browserNotifications: true })
          toast.success(copy.notifications.promptGranted)
        } else if (next === 'denied') {
          toast.error(copy.notifications.promptDenied)
        }
      })
      .finally(() => setRequesting(false))
  }

  return (
    <>
      <span
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-slot="notification-ask-status"
        className="sr-only"
      >
        {show ? copy.notifications.promptStatus : ''}
      </span>
      <AnimatePresence>
        {show ? (
          <motion.div
            key="notification-ask"
            className={cn(
              'mx-4 shrink-0 sm:mx-auto sm:w-full sm:max-w-(--chat-width)',
              compact ? 'mt-1.5' : 'mt-2',
            )}
            variants={reduced ? ASK_FADE : presets.enterUp}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <NotificationAskNote
              body={body}
              requesting={requesting}
              compact={compact}
              onAllow={allow}
              onLater={dismiss}
              onDismiss={dismiss}
            />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </>
  )
}
