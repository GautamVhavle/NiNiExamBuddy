import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import type {
  ChatRequestBody,
  NiniUIMessage,
  PersonaConfig,
  SoulPayload,
  ThreadMemory,
} from '../../shared/types.ts'
import { assembleMessages, fitToBudget } from '../ai/context.ts'
import { buildSystemPrompt, buildSystemPromptParts } from '../ai/prompts/system.ts'

const persona: PersonaConfig = {
  id: 'nini',
  name: 'NiNi',
  emoji: '🦉',
  tagline: 'Study buddy',
  soul: 'Playful owl tutor.',
  sarcasm: 3,
  style: 'analogies',
  analogyWorlds: ['cricket'],
  catchphrases: [],
  greeting: 'Hi',
  accent: 0,
  builtIn: true,
}

const soul: SoulPayload = {
  profile: {
    name: 'Riya',
    addressAs: 'dost',
    stage: 'class-11-12-science',
    strongSubjects: ['Biology'],
    scarySubjects: ['Physics'],
    interests: ['cricket'],
    learnStyle: 'analogies',
    hinglish: 'balanced',
    roastLevel: 3,
    updatedAt: 1,
  },
  memories: [
    { id: 'm1', kind: 'preference', text: 'Formula se pehle example chahiye' },
    { id: 'm2', kind: 'struggle', text: 'Projectile motion mein confuse hoti hai' },
  ],
  struggles: ['projectile motion'],
}

const threadMemory: ThreadMemory = {
  summary: 'Vectors aur motion ke basics samjhe.',
  concepts: ['vectors'],
  struggles: [],
  openLoops: [],
  upToMessageId: 'u1',
}

const userMessage = (id: string, text: string): NiniUIMessage => ({
  id,
  role: 'user',
  parts: [{ type: 'text', text }],
})

const assistantMessage = (id: string, text: string): NiniUIMessage => ({
  id,
  role: 'assistant',
  parts: [{ type: 'text', text }],
})

function request(messages: NiniUIMessage[], overrides: Partial<ChatRequestBody> = {}): ChatRequestBody {
  return {
    id: 'thread-1',
    messages,
    tier: 'chhota',
    persona,
    soul,
    intent: 'chat',
    context: [],
    wantTitle: false,
    wantMemoryOps: false,
    ...overrides,
  }
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content
    .map((block) => {
      if (typeof block !== 'object' || block === null) return ''
      const record = block as { type?: unknown; text?: unknown }
      return record.type === 'text' && typeof record.text === 'string' ? record.text : ''
    })
    .join('\n')
}

describe('stable prefix + L5 learner memories', () => {
  it('keeps system prompt parts identical when only selected memories/struggles change', () => {
    const variants: SoulPayload[] = [
      soul,
      {
        ...soul,
        memories: [{ id: 'm9', kind: 'interest', text: 'Cricket analogies pasand hain' }],
        struggles: ['organic chemistry'],
      },
      { ...soul, memories: [], struggles: [] },
    ]
    const promptInput = {
      persona,
      soul,
      folderBrief: 'Class 11 Physics',
      selfLearn: {
        notes: [{ text: 'Chhote steps mein samjhao', kind: 'preference' as const, scope: 'thread' as const }],
      },
      threadMemory,
      teachMode: false,
    }
    const parts = variants.map((variant) => buildSystemPromptParts({ ...promptInput, soul: variant }))
    for (const next of parts.slice(1)) {
      assert.equal(next.rules, parts[0].rules)
      assert.equal(next.persona, parts[0].persona)
      assert.equal(next.soul, parts[0].soul)
      assert.equal(next.folderBrief, parts[0].folderBrief)
      assert.equal(next.selfLearn, parts[0].selfLearn)
      assert.equal(next.threadMemory, parts[0].threadMemory)
    }
    // Static rules never interpolate persona or soul values.
    assert.ok(!parts[0].rules.includes('Riya'))
    assert.ok(!parts[0].rules.includes('Playful owl tutor'))
    assert.ok(!parts[0].rules.includes('Formula se pehle example chahiye'))
    assert.equal(
      buildSystemPrompt(promptInput),
      [parts[0].rules, parts[0].persona, parts[0].soul, parts[0].folderBrief, parts[0].selfLearn, parts[0].threadMemory]
        .filter(Boolean)
        .join('\n\n'),
    )
  })

  it('renders selected memories and shaky concepts in the last user message, not the system prompt', async () => {
    const assembled = await assembleMessages(request([userMessage('u1', 'Projectile motion samjhao')]), false)
    const systemText = textOf(assembled[0].content)
    const lastUserText = textOf(assembled[assembled.length - 1].content)
    assert.ok(!systemText.includes('Formula se pehle example chahiye'))
    assert.ok(!systemText.includes('projectile motion'))
    assert.ok(lastUserText.includes('<learner_memories>'))
    assert.ok(lastUserText.includes('Formula se pehle example chahiye'))
    assert.ok(lastUserText.includes('Currently shaky on: projectile motion'))

    const fitted = fitToBudget(assembled, 'chhota')
    assert.ok(fitted.layerTokens.learnerMemories > 0)
    assert.ok(fitted.layerTokens.rules > 0)
    assert.ok(fitted.layerTokens.history > 0)
    assert.equal(fitted.layerTokens.studyMaterial, 0)
  })

  it('trims oversized history and reports accurate layer tokens', async () => {
    const history: NiniUIMessage[] = []
    for (let index = 0; index < 16; index += 1) {
      history.push(userMessage(`u${index}`, `Question ${index} ${'x'.repeat(1200)}`))
      history.push(assistantMessage(`a${index}`, `Answer ${index} ${'y'.repeat(1200)}`))
    }
    history.push(userMessage('latest', 'Aakhri sawaal'))
    const assembled = await assembleMessages(request(history), false)
    const fitted = fitToBudget(assembled, 'chhota')
    assert.equal(fitted.trimmed, true)
    assert.ok(fitted.layerTokens.history <= 8_000)
    assert.ok(fitted.messages.length >= 2)
  })
})
