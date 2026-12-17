// Device platform fingerprint for UI hints (keyboard shortcuts, modifier keys
// and touch vs desktop surfaces). Everything runs locally in the browser: we
// read the UA hints and pointer capabilities and never send anything anywhere.
import { useSyncExternalStore } from 'react'

/** The five shortcut surfaces the app tailors its hints for. */
export type PlatformId = 'mac' | 'windows' | 'linux' | 'tablet' | 'phone'

export type PlatformInfo = {
  id: PlatformId
  /** Keyboard-first desktop OS (mac, windows, linux). */
  desktop: boolean
  /** Apple desktop where ⌘ is the primary accelerator. */
  apple: boolean
  /** Touch-first device (phone or tablet). */
  touch: boolean
  /** Primary modifier label used in Kbd hints. */
  modifier: '⌘' | 'Ctrl'
}

type UserAgentDataLike = { platform?: unknown; mobile?: unknown }

const FALLBACK: PlatformInfo = {
  id: 'windows',
  desktop: true,
  apple: false,
  touch: false,
  modifier: 'Ctrl',
}

function platformInfo(id: PlatformId): PlatformInfo {
  if (id === 'mac') return { id, desktop: true, apple: true, touch: false, modifier: '⌘' }
  if (id === 'windows') return { id, desktop: true, apple: false, touch: false, modifier: 'Ctrl' }
  if (id === 'linux') return { id, desktop: true, apple: false, touch: false, modifier: 'Ctrl' }
  return { id, desktop: false, apple: false, touch: true, modifier: 'Ctrl' }
}

function readUserAgentData(): UserAgentDataLike | null {
  if (typeof navigator === 'undefined') return null
  const data = (navigator as Navigator & { userAgentData?: unknown }).userAgentData
  return typeof data === 'object' && data !== null ? (data as UserAgentDataLike) : null
}

function readUaPlatform(data: UserAgentDataLike | null): string {
  return typeof data?.platform === 'string' ? data.platform.toLowerCase() : ''
}

function matches(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  try {
    return window.matchMedia(query).matches
  } catch {
    return false
  }
}

/**
 * Resolves the platform from UA Client Hints (Chromium), `navigator.platform`
 * and the user agent, with pointer capabilities to separate phones and tablets
 * from touch-screen laptops. iPadOS is the interesting one: it asks for the
 * desktop site and reports `MacIntel`, so multi-touch points are what reveal it.
 */
function detectPlatform(): PlatformInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return FALLBACK

  const ua = navigator.userAgent || ''
  const legacyPlatform = navigator.platform || ''
  const data = readUserAgentData()
  const uaPlatform = readUaPlatform(data)
  const uaMobile = data?.mobile === true
  const touchPoints = typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0
  const coarse = matches('(pointer: coarse)')
  const fine = matches('(pointer: fine)')
  const hoverNone = matches('(hover: none)')
  const anyHover = matches('(any-hover: hover)')
  const touch = touchPoints > 0 || coarse
  // A touch laptop with a trackpad/mouse reports a fine pointer and hover;
  // a phone/tablet (or a convertible in tablet mode) is touch-only.
  const touchOnly = touch && coarse && !fine && (hoverNone || !anyHover)

  const isIphone = /iPhone|iPod/i.test(ua) || /iphone|ipod/i.test(legacyPlatform)
  const appleDescriptor =
    /Macintosh|Mac OS X/i.test(ua) || /^mac/i.test(legacyPlatform) || uaPlatform === 'macos'
  const isIpad =
    /iPad/i.test(ua) ||
    /ipad/i.test(legacyPlatform) ||
    (appleDescriptor && !isIphone && touchPoints > 1)
  const isAndroid =
    /Android/i.test(ua) || /android/i.test(legacyPlatform) || uaPlatform === 'android'
  const androidPhone =
    isAndroid && (/Mobile/i.test(ua) || /mobile/i.test(legacyPlatform) || uaMobile)
  const isWindowsPhone = /Windows Phone|IEMobile|WPDesktop/i.test(ua)
  const isCrOs = /CrOS/i.test(ua) || uaPlatform === 'chrome os'
  const isWindows =
    !isWindowsPhone &&
    (/Windows/i.test(ua) || /^win/i.test(legacyPlatform) || uaPlatform === 'windows')
  const isLinux =
    !isAndroid &&
    (isCrOs || /Linux|X11/i.test(ua) || /linux/i.test(legacyPlatform) || uaPlatform === 'linux')
  const isMac = appleDescriptor && !isIpad && !isIphone

  if (isIphone || isWindowsPhone) return platformInfo('phone')
  if (isIpad) return platformInfo('tablet')
  if (isAndroid) return platformInfo(androidPhone ? 'phone' : 'tablet')

  if (touchOnly) {
    // No mobile UA, but no hover/fine pointer either (Surface in tablet mode or
    // a Linux/ChromeOS tablet): size decides phone vs tablet.
    const shortSide = Math.min(
      window.screen?.width || window.innerWidth || 0,
      window.screen?.height || window.innerHeight || 0,
    )
    return platformInfo(shortSide > 0 && shortSide < 600 ? 'phone' : 'tablet')
  }

  if (isMac) return platformInfo('mac')
  if (isWindows) return platformInfo('windows')
  if (isLinux) return platformInfo('linux')
  return FALLBACK
}

function platformSignature(): string {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'ssr'
  const data = readUserAgentData()
  return [
    navigator.userAgent || '',
    navigator.platform || '',
    readUaPlatform(data),
    data?.mobile === true ? 'm' : '',
    typeof navigator.maxTouchPoints === 'number' ? navigator.maxTouchPoints : 0,
    matches('(pointer: coarse)'),
    matches('(pointer: fine)'),
    matches('(hover: none)'),
    matches('(any-hover: hover)'),
    window.screen?.width ?? 0,
    window.screen?.height ?? 0,
  ].join('|')
}

let cachedSignature = ''
let cachedPlatform: PlatformInfo | null = null

/** Current platform snapshot (stable referentially while the device is unchanged). */
export function getPlatform(): PlatformInfo {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return FALLBACK
  const nextSignature = platformSignature()
  if (cachedPlatform !== null && cachedSignature === nextSignature) return cachedPlatform
  cachedSignature = nextSignature
  cachedPlatform = detectPlatform()
  return cachedPlatform
}

function getServerPlatform(): PlatformInfo {
  return FALLBACK
}

const POINTER_QUERIES = ['(pointer: coarse)', '(pointer: fine)', '(hover: none)', '(any-hover: hover)']

function subscribeToPlatform(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {}
  const lists: MediaQueryList[] = []
  if (typeof window.matchMedia === 'function') {
    for (const query of POINTER_QUERIES) {
      try {
        const list = window.matchMedia(query)
        list.addEventListener('change', onChange)
        lists.push(list)
      } catch {
        // Match-media can throw in unusual embeds; resize still covers it.
      }
    }
  }
  window.addEventListener('resize', onChange)
  window.addEventListener('orientationchange', onChange)
  return () => {
    for (const list of lists) list.removeEventListener('change', onChange)
    window.removeEventListener('resize', onChange)
    window.removeEventListener('orientationchange', onChange)
  }
}

/** React binding for the platform fingerprint; re-evaluates on viewport/pointer changes. */
export function usePlatform(): PlatformInfo {
  return useSyncExternalStore(subscribeToPlatform, getPlatform, getServerPlatform)
}
