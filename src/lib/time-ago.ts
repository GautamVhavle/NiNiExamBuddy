// src/lib/time-ago.ts, compact Hinglish relative time for chat rows.
import { copy } from '@/copy'

export function formatAgo(timestamp: number, now: number): string {
  const minutes = Math.floor(Math.max(0, now - timestamp) / 60_000)
  if (minutes < 1) return copy.chats.ago.now
  if (minutes < 60) return copy.chats.ago.minutes.replace('{count}', String(minutes))
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return copy.chats.ago.hours.replace('{count}', String(hours))
  const days = Math.floor(hours / 24)
  if (days < 7) return copy.chats.ago.days.replace('{count}', String(days))
  if (days < 30) return copy.chats.ago.weeks.replace('{count}', String(Math.floor(days / 7)))
  if (days < 365) return copy.chats.ago.months.replace('{count}', String(Math.floor(days / 30)))
  return copy.chats.ago.years.replace('{count}', String(Math.floor(days / 365)))
}
