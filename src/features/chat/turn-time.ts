// src/features/chat/turn-time.ts, time formatting shared by the turn header
// and the user sticky-note footer (Task 4.3).
const TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  hour: 'numeric',
  minute: '2-digit',
})

const FULL_TIME_FORMAT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
})

export function turnTimeLabel(value: number): string {
  return TIME_FORMAT.format(new Date(value))
}

export function turnTimeTitle(value: number): string {
  return FULL_TIME_FORMAT.format(new Date(value))
}
