export { cn } from 'cn'

/** Local calendar day as YYYY-MM-DD, for human-readable backup filenames. */
export function localDateStamp(date: Date = new Date()): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}
