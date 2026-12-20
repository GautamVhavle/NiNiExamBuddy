import { useEffect } from 'react'
import { copy } from '@/copy'

/** Landing document title (`index.html`); restored whenever no screen owns the tab. */
export const BASE_TITLE =
  'NiNiExamBuddy: Hinglish AI Study Buddy | Padhai, but make it a roast'

/** Brand suffix shared by every in-app tab title, including `/studio/:kind/:id`. */
export const PAGE_TITLE_SUFFIX = ' · NiNiExamBuddy'

/** Formats `{title} · NiNiExamBuddy` with the shared suffix. */
export function formatPageTitle(title: string): string {
  return `${title}${PAGE_TITLE_SUFFIX}`
}

/**
 * Owns `document.title` for one screen: `{title} · NiNiExamBuddy`, or the
 * pending "Naya chat" label while `options.pending` is true. A missing title
 * and unmount both restore `BASE_TITLE`. Call from a single owner per screen
 * (PageShell string titles, ChatRoute, login) so two hooks never fight.
 */
export function usePageTitle(
  title: string | null | undefined,
  options?: { pending?: boolean },
): void {
  const pending = options?.pending ?? false
  const effectiveTitle = pending ? copy.empty.loading.titlePending : title?.trim()
  useEffect(() => {
    document.title = effectiveTitle ? formatPageTitle(effectiveTitle) : BASE_TITLE
    return () => {
      document.title = BASE_TITLE
    }
  }, [effectiveTitle])
}
