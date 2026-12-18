// API origin switch: empty keeps same-origin /api/* (Vercel or local dev);
// set VITE_API_BASE_URL to the Cloud Run service origin to call it directly.
const rawBase = import.meta.env.VITE_API_BASE_URL?.trim() ?? ''
const API_BASE_URL = rawBase.replace(/\/+$/, '')

export function apiUrl(path: string): string {
  if (!API_BASE_URL) return path
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
}
