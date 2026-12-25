// src/features/soul/WelcomeRoute.tsx, `/welcome` first-run "Pehle intro".
// Done: save soul, seed onboarding memories, set the default persona, create the
// "Pehli mulaqat 👋" thread with a welcome user message (`intent: 'welcome'`)
// and open it so ChatView streams the personalised welcome reply. Skipping is
// not allowed: onboarding is mandatory before any app route opens.
import { useCallback, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { nanoid } from 'nanoid'
import { LIMITS } from '@shared/limits'
import { isDeniedMemoryText } from '@shared/memory-safety'
import type { MemoryKind, NiniUIMessage, Soul } from '@shared/types'
import { copy, g } from '@/copy'
import { addMemory, listMemories } from '@/lib/repos/memories'
import { saveMessages } from '@/lib/repos/messages'
import { saveSoul } from '@/lib/repos/soul'
import { createThread, purgeThread, softDeleteThread } from '@/lib/repos/threads'
import { useSettings } from '@/stores/settings'
import { usePersonas } from '@/features/personas/usePersonas'
import { useOnboardingStatus } from './onboarding-gate'
import { resolvePostOnboardingDestination } from '@/features/auth/entry-guard'
import { OnboardingFlow } from './OnboardingFlow'
import { RouteLoadingScene } from '@/components/experience/RouteLoadingScene'
import { usePageTitle } from '@/hooks/use-page-title'

type SeedMemory = { text: string; kind: MemoryKind }

async function seedOnboardingMemories(soul: Soul): Promise<void> {
  const existing = await listMemories()
  const seen = new Set(
    existing.map((memory) => `${memory.kind}:${memory.text.toLowerCase()}`),
  )
  let room = Math.max(0, LIMITS.memory.maxItems - existing.length)
  if (room === 0) return

  const seeds: SeedMemory[] = []
  for (const interest of soul.interests.slice(0, LIMITS.soul.listItems)) {
    seeds.push({
      kind: 'interest',
      text: copy.onboarding.memories.interest.replace('{value}', interest),
    })
  }
  for (const subject of soul.scarySubjects.slice(0, LIMITS.soul.listItems)) {
    seeds.push({
      kind: 'struggle',
      text: copy.onboarding.memories.struggle.replace('{value}', subject),
    })
  }
  if (soul.examGoal) {
    seeds.push({
      kind: 'goal',
      text: copy.onboarding.memories.goal.replace('{value}', soul.examGoal),
    })
  }

  for (const seed of seeds) {
    if (room <= 0) break
    const text = seed.text
      .replace(/[<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, LIMITS.memory.text)
    if (!text || isDeniedMemoryText(text)) continue
    const key = `${seed.kind}:${text.toLowerCase()}`
    if (seen.has(key)) continue
    await addMemory({ text, kind: seed.kind, source: 'onboarding' })
    seen.add(key)
    room -= 1
  }
}

function buildWelcomeText(soul: Soul): string {
  const verb = g(
    soul.addressAs,
    copy.onboarding.welcomeVerb.masc,
    copy.onboarding.welcomeVerb.fem,
    copy.onboarding.welcomeVerb.neutral,
  )
  return copy.onboarding.welcomeMessage.replace('{verb}', verb)
}

export default function WelcomeRoute() {
  usePageTitle(copy.a11y.routeNames.welcome)
  const navigate = useNavigate()
  const personas = usePersonas()
  const onboarding = useOnboardingStatus()
  const [finishing, setFinishing] = useState(false)

  const handleDone = useCallback(
    async (soul: Soul, personaId: string): Promise<{ threadId: string }> => {
      setFinishing(true)
      try {
        // Reject (not swallow) on any storage failure: OnboardingFlow shows an
        // inline error and keeps the learner on the last step to retry.
        const soulSaved = await saveSoul(soul)
        if (!soulSaved) throw new Error('soul save failed')
        // Onboarding memories are a bonus: a failure must not block the intro.
        await seedOnboardingMemories(soul).catch(() => undefined)

        const settings = useSettings.getState()
        const thread = await createThread({
          title: copy.onboarding.welcomeThreadTitle.replace(
            '{name}',
            soul.name.trim() || 'Teri',
          ),
          titleStatus: 'manual',
          personaId,
          tier: settings.defaultTier,
        })
        const welcomeMessage: NiniUIMessage = {
          id: nanoid(),
          role: 'user',
          parts: [{ type: 'text', text: buildWelcomeText(soul) }],
          metadata: { createdAt: Date.now(), intent: 'welcome' },
        }
        const messagesSaved = await saveMessages(thread.id, [welcomeMessage])
        if (!messagesSaved) {
          // Do not leave an empty orphan thread behind; the retry makes a fresh one.
          // purgeThread only removes soft-deleted rows, so mark it deleted first.
          await softDeleteThread(thread.id)
            .then(() => purgeThread(thread.id))
            .catch(() => undefined)
          throw new Error('welcome message save failed')
        }

        settings.set({ defaultPersonaId: personaId, onboarding: 'done' })
        return { threadId: thread.id }
      } catch (error) {
        setFinishing(false)
        throw error
      }
    },
    [],
  )

  // The flow plays the ADMITTED ceremony first, then hands back the thread to open.
  const handleFinished = useCallback(
    (result: { threadId: string }) => {
      // Always the freshly created first chat, never a pre-login CTA target.
      navigate(resolvePostOnboardingDestination(result.threadId), { replace: true })
    },
    [navigate],
  )

  // Kept as a safe no-op for the shared OnboardingFlow API: `/welcome` never
  // allows skipping, and the route guard would reject a skipped learner anyway.
  const handleSkip = useCallback(() => undefined, [])

  // Already done (or a saved soul healed the flag): Settings › Tu "Intro dobara de"
  // reuses OnboardingFlow directly, so `/welcome` never re-asks the intro.
  if (onboarding === 'done' && !finishing) {
    return <Navigate to="/chat" replace />
  }
  if (onboarding === 'checking') return <RouteLoadingScene />

  return (
    <main
      data-slot="welcome-route"
      className="flex h-dvh min-h-0 w-full flex-col bg-background text-foreground"
    >
      <h1 className="sr-only">{copy.a11y.routeNames.welcome}</h1>
      <OnboardingFlow
        personas={personas.all}
        onDone={handleDone}
        onFinished={handleFinished}
        onSkip={handleSkip}
        allowSkip={false}
      />
    </main>
  )
}
