// Downloads a saved game as a standalone .html file.
import type { GameRecord } from '@/lib/db'

function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || 'nini-game'
}

export function downloadGameHtml(game: Pick<GameRecord, 'title' | 'html'>): void {
  const blob = new Blob([game.html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${slugifyFilename(game.title)}.html`
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_500)
}
