// Downloads a saved studio artifact (game, cheat sheet or visual) as a
// standalone .html file. The exported file is self-contained; opening it runs
// the generated page directly (not inside the app sandbox), so no app data is
// reachable from it.
function slugifyFilename(title: string, fallback: string): string {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
  return slug || fallback
}

export function downloadArtifactHtml(
  artifact: { title: string; html: string },
  fallbackSlug = 'nini-artifact',
): void {
  const blob = new Blob([artifact.html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${slugifyFilename(artifact.title, fallbackSlug)}.html`
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1_500)
}
