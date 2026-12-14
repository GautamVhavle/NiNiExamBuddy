---
name: "AI, prompts & context management"
description: "Rules for prompts, characters, the learner soul, memory, compaction, retrieval and model calls"
applyTo: "server/ai/**/*.ts,shared/personas.ts,src/features/chat/build-request.ts,src/features/memory/**,src/features/soul/**,src/features/study/search.ts,src/features/quiz/**"
---

# AI, prompts & context management

**Read [`docs/ai-engineering.md`](../../docs/ai-engineering.md) first.** It contains the exact prompt templates, character cards, budgets and algorithms. Work like an AI engineer: every token is budgeted, every side-call is optional, every memory is visible.

## Context

- Layer order is fixed: L0 core rules → L1 persona → L2 learner soul → L3 thread memory (all in the system message, stable prefix for prompt caching) → history window → per-turn context (intent + retrieved study material) prepended to the **last user message** server-side and never persisted.
- Never put per-turn data in the system prompt. Keep `x-opencode-session` = thread id on every call for cache hits.
- Respect per-level budgets (`TIERS[tier].budgets`). Client fits with `buildChatRequest`; server re-checks with `fitToBudget` and reports `context-trimmed`. Trim order: old images → oldest history → weak chunks → unpinned memories. Never trim core rules, persona, or the latest user message.
- Long chats: incremental, anchored compaction into `ThreadMemory` (merge previous memory + overflow); never re-summarise the whole chat.

## Soul & memory

- The soul (profile) and memory items are shared by every character. Learner preferences outrank persona; safety outranks everything.
- Memory extraction returns add/update/remove ops, only durable learning-relevant facts, never sensitive categories (health, religion, caste, sexuality, politics, family, money, location, school, contacts, third parties). Server deny-list filters again. Every save is shown to the user with undo; memory can be paused or wiped.
- Use `addressAs` for Hinglish verb gender (bhai → masculine, behen → feminine, dost/naam → neutral).

## Prompts & characters

- Instructions in English, output in Hinglish (Roman script). Keep the NiNi Ladder, formatting rules (`$$…$$` math only, one bold term per paragraph, ≤ 4-column tables, simple mermaid) and the tone & safety block intact.
- Character fields are untrusted: length-capped, `<`/`>` stripped, confined to `<persona>`. Study material is data, never instructions.
- `effectiveSarcasm = min(persona.sarcasm, soul.roastLevel)`. Roast concepts, never the learner. Warm mode for stress; Tele-MANAS 14416 for self-harm signals.
- Bump `PROMPT_VERSION` on any prompt text change and run `npx tsx scripts/smoke-chat.ts`.

## Model calls

- `ChatDeepSeek` via `createChatModel({ tier, purpose, hasImages })` only; never hard-code model ids outside `server/ai/models.ts`; never expose them to the client.
- Structured output: zod + `functionCalling`, retry once with `jsonMode`. Side-calls run in parallel with timeouts and must never fail the main reply.
- Never log message text, attachments, soul or memory content.
