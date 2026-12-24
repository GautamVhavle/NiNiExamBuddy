// src/features/mic/errors.ts, user-safe Hinglish errors for local speech input.
import { copy } from '@/copy'

export type MicErrorCode =
  | 'unsupported'
  | 'permission'
  | 'nom'
  | 'mic'
  | 'download'
  | 'engine'
  | 'cancelled'
  | 'load'
  | 'unload'
  | 'delete'

export class MicError extends Error {
  readonly code: MicErrorCode

  constructor(code: MicErrorCode, message: string) {
    super(message)
    this.name = 'MicError'
    this.code = code
  }
}

export function micErrorMessage(error: unknown, fallback = copy.mic.errors.engine): string {
  return error instanceof MicError ? error.message : fallback
}
