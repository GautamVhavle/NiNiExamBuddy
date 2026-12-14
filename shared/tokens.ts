// shared/tokens.ts

/** Token estimate used for every budget check: ceil(chars / 3.5) (docs/ai-engineering §3). */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 3.5)
}
