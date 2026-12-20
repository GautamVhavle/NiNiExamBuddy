import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { copy } from '@/copy'
import { BASE_TITLE, PAGE_TITLE_SUFFIX } from '@/hooks/use-page-title'

function normalizePathname(pathname: string): string {
  if (pathname.length <= 1) return '/'
  return pathname.replace(/\/+$/, '')
}

/** Plain page name for shell routes from `copy.a11y.routeNames`; null when unmapped. */
function routeNameForPathname(pathname: string): string | null {
  const names = copy.a11y.routeNames
  const path = normalizePathname(pathname)
  if (path === '/chat') return names.newChat
  if (/^\/c\/[^/]+$/.test(path)) return names.chat
  if (path === '/library') return names.library
  if (path === '/characters') return names.characters
  if (path === '/characters/new' || /^\/characters\/[^/]+$/.test(path)) return names.character
  if (path === '/chats') return names.allChats
  if (/^\/f\/[^/]+$/.test(path)) return names.folders
  if (path === '/progress') return names.progress
  if (path === '/games') return names.games
  if (path === '/cheatsheets') return names.cheatSheets
  if (path === '/visualisations') return names.visualisations
  if (path === '/flashcards') return names.flashcards
  if (path === '/settings' || path.startsWith('/settings/')) return names.settings
  if (path === '/quiz') return names.quiz
  if (path === '/welcome') return names.welcome
  if (/^\/studio\/[^/]+\/[^/]+$/.test(path)) return names.studio
  if (path === '/login' || path === '/callback') return names.login
  return null
}

function stripTitleSuffix(title: string): string {
  return title.endsWith(PAGE_TITLE_SUFFIX)
    ? title.slice(0, -PAGE_TITLE_SUFFIX.length)
    : title
}

/** Page name to announce: the mapped route name, else the screen's document title. */
function pageNameForPathname(pathname: string): string {
  const mapped = routeNameForPathname(pathname)
  if (mapped) return mapped
  const raw = document.title.trim()
  if (raw && raw !== BASE_TITLE) {
    const name = stripTitleSuffix(raw)
    if (name) return name
  }
  // Any unmatched pathname inside the shell renders the 404 route.
  return copy.a11y.routeNames.notFound
}

/**
 * The shell's single polite route-change live region (docs/design-system.md
 * §4): announces the new page name once per pathname change, never on first
 * mount. Kept separate from the chat `reply-announcer` in `ChatView`.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation()
  const [announcement, setAnnouncement] = useState('')
  const lastPathname = useRef(pathname)

  useEffect(() => {
    if (lastPathname.current === pathname) return
    lastPathname.current = pathname
    // Clear first so two routes with the same page name still re-announce; the
    // next frame reads the title after the screen's title owner has run.
    setAnnouncement('')
    const frame = window.requestAnimationFrame(() => {
      setAnnouncement(pageNameForPathname(pathname))
    })
    return () => window.cancelAnimationFrame(frame)
  }, [pathname])

  return (
    <div
      data-slot="route-announcer"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {announcement}
    </div>
  )
}
