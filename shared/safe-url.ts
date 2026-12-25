// shared/safe-url.ts, conservative URL guards for model-authored markdown.
// Anchors and images coming from assistant replies must never execute script
// URLs or fetch arbitrary data schemes; CSP remains the second layer.

const SCHEME = /^([a-zA-Z][a-zA-Z0-9+.-]*):/
const SAFE_LINK_SCHEMES = new Set(['http', 'https', 'mailto'])
const SAFE_IMAGE_DATA_URL =
  /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/i

function hasControlChar(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 0x1f || code === 0x7f) return true
  }
  return false
}

function cleanUrl(value: string | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (trimmed.length === 0 || hasControlChar(trimmed)) return null
  // Protocol-relative URLs and any backslash (browsers normalize `/\` to `//`)
  // can escape the current origin.
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return null
  return trimmed
}

function isRelativePath(value: string): boolean {
  return (
    value.startsWith('#') ||
    value.startsWith('/') ||
    value.startsWith('./') ||
    value.startsWith('../') ||
    !SCHEME.test(value)
  )
}

/**
 * Allows http(s), mailto and same-origin relative hrefs. Everything else
 * (`javascript:`, `data:`, `vbscript:`, protocol-relative, control chars)
 * returns null so callers render plain text.
 */
export function safeMarkdownHref(href: string | undefined): string | null {
  const value = cleanUrl(href)
  if (!value) return null
  if (isRelativePath(value)) return value
  const scheme = SCHEME.exec(value)?.[1]?.toLowerCase()
  if (!scheme) return value
  return SAFE_LINK_SCHEMES.has(scheme) ? value : null
}

/**
 * Allows https(s), same-origin relative image paths and raster base64 data
 * URLs (png/jpeg/webp/gif). Rejects SVG data URLs and all unsupported schemes.
 */
export function safeMarkdownImageSrc(src: string | undefined): string | null {
  const value = cleanUrl(src)
  if (!value) return null
  if (value.toLowerCase().startsWith('data:')) {
    return SAFE_IMAGE_DATA_URL.test(value) ? value : null
  }
  if (isRelativePath(value)) return value
  const scheme = SCHEME.exec(value)?.[1]?.toLowerCase()
  if (scheme === 'http' || scheme === 'https') return value
  return null
}

/** True when a safe href leaves the app origin and needs `target="_blank"`. */
export function isExternalHref(href: string): boolean {
  return /^(?:https?:|mailto:)/i.test(href)
}
