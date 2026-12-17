// One-time, dismissible in-chat ask for browser notification permission.
// The actual permission prompt only runs on a direct user click (browser rule).
import { useEffect, useState } from 'react'
import { BellRingIcon, XIcon } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import {
  getNotificationPermission,
  notificationsSupported,
  requestNotificationPermission,
  type NotifyPermission,
} from '@/lib/notifications'
import { useSettings } from '@/stores/settings'
import { scopedKey } from '@/lib/user-scope'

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

export function NotificationAsk() {
  const browserNotifications = useSettings((state) => state.browserNotifications)
  const setSettings = useSettings((state) => state.set)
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

  if (hidden || browserNotifications || permission !== 'default') return null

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
    <div
      data-slot="notification-ask"
      className="mx-4 mt-2 shrink-0 sm:mx-auto sm:w-full sm:max-w-(--chat-width)"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-soft">
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent text-primary"
        >
          <BellRingIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 basis-48 flex-col gap-0.5">
          <p className="min-w-0 font-sans text-sm font-semibold text-foreground wrap-break-word">
            {copy.notifications.promptTitle}
          </p>
          <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.notifications.promptBody}
          </p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          <Button
            type="button"
            size="sm"
            className="min-h-11 px-3"
            disabled={requesting}
            onClick={allow}
          >
            {copy.notifications.promptAllow}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11 px-3"
            onClick={dismiss}
          >
            {copy.notifications.promptLater}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            className="size-11 shrink-0"
            aria-label={copy.notifications.promptDismissAria}
            onClick={dismiss}
          >
            <XIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}
