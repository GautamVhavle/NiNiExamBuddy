// server/ai/prompts/version.ts — bump whenever any prompt text changes (docs/ai-engineering §9-10).
// The constant lives in `shared/prompt-version.ts` so Settings › About can show
// it read-only without importing server code.

export { PROMPT_VERSION } from '../../../shared/prompt-version.ts'
