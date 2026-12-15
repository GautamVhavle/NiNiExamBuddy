// src/lib/notifications.ts, browser notification permission + delivery.
// Local-only: notifications are user-triggered or fire for background
// completions (chat reply, quiz ready) only when the learner opted in.
import { useSettings } from '@/stores/settings'

export type NotifyPermission = 'unsupported' | 'default' | 'denied' | 'granted'

export function notificationsSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'Notification' in window &&
    typeof Notification !== 'undefined'
  )
}

export function getNotificationPermission(): NotifyPermission {
  if (!notificationsSupported()) return 'unsupported'
  try {
    return Notification.permission
  } catch {
    return 'unsupported'
  }
}

/** Must be called inside a user gesture. Returns the resulting permission. */
export async function requestNotificationPermission(): Promise<NotifyPermission> {
  if (!notificationsSupported()) return 'unsupported'
  try {
    const result = await Notification.requestPermission()
    return result
  } catch {
    return getNotificationPermission()
  }
}

export type BrowserNotificationOptions = {
  body?: string
  tag?: string
  /** Runs after the browser focuses this tab. */
  onClick?: () => void
}

/**
 * Shows a system notification when notifications are enabled in settings and
 * the browser permission is granted. Never throws; returns true if shown.
 */
export function notifyIfEnabled(
  title: string,
  options: BrowserNotificationOptions = {},
): boolean {
  const setting = useSettings.getState().browserNotifications
  if (!setting) return false
  if (getNotificationPermission() !== 'granted') return false
  try {
    const notification = new Notification(title, {
      body: options.body,
      tag: options.tag,
      icon: '/favicon.svg',
      badge: '/favicon.svg',
      silent: false,
    })
    notification.onclick = () => {
      try {
        window.focus()
        options.onClick?.()
      } finally {
        notification.close()
      }
    }
    window.setTimeout(() => {
      try {
        notification.close()
      } catch {
        // already closed
      }
    }, 12_000)
    return true
  } catch {
    return false
  }
}

/** Only surface system notifications when the tab is actually in the background. */
export function isPageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}
