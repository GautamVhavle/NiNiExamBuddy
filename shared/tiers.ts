// shared/tiers.ts, client-visible level info; provider models live only in server/ai/models.ts
import type { TierId } from './types.ts'

export type TierInfo = {
  id: TierId
  label: string
  size: 'S' | 'M' | 'L' | 'XL' | 'XXL'
  emoji: string
  blurb: string
  vision: boolean
  budgets: {
    soulTokens: number
    threadMemoryTokens: number
    folderBriefTokens: number
    contextTokens: number
    historyTokens: number
    maxOutputTokens: number
  }
}

// Budgets from docs/ai-engineering §3; labels/sizes/vision from PLAN §4.2.
export const TIERS: Record<TierId, TierInfo> = {
  chhota: {
    id: 'chhota',
    label: 'Chhota Recharge',
    size: 'S',
    emoji: '🔋',
    blurb: 'Chhote doubts, quick jawab, halka recharge, seedha kaam.',
    vision: true,
    budgets: {
      soulTokens: 400,
      threadMemoryTokens: 500,
      folderBriefTokens: 240,
      contextTokens: 4_000,
      historyTokens: 8_000,
      maxOutputTokens: 2_000,
    },
  },
  medium: {
    id: 'medium',
    label: 'Medium Masala',
    size: 'M',
    emoji: '🌶️',
    blurb: 'Roz ki padhai ka default, concepts, photos aur balanced masala.',
    vision: true,
    budgets: {
      soulTokens: 600,
      threadMemoryTokens: 800,
      folderBriefTokens: 240,
      contextTokens: 12_000,
      historyTokens: 24_000,
      maxOutputTokens: 6_000,
    },
  },
  bada: {
    id: 'bada',
    label: 'Bada Packet',
    size: 'L',
    emoji: '📦',
    blurb: 'Lambe chapters ka bada packet, detailed answers, gadhaai full.',
    vision: false,
    budgets: {
      soulTokens: 800,
      threadMemoryTokens: 1_000,
      folderBriefTokens: 240,
      contextTokens: 16_000,
      historyTokens: 32_000,
      maxOutputTokens: 8_000,
    },
  },
  xl: {
    id: 'xl',
    label: 'Topper Mode',
    size: 'XL',
    emoji: '🎯',
    blurb: 'Topper mode, exam-level depth, traps aur shortcuts.',
    vision: false,
    budgets: {
      soulTokens: 800,
      threadMemoryTokens: 1_200,
      folderBriefTokens: 240,
      contextTokens: 24_000,
      historyTokens: 48_000,
      maxOutputTokens: 12_000,
    },
  },
  baahubali: {
    id: 'baahubali',
    label: 'Baahubali Brain',
    size: 'XXL',
    emoji: '💪',
    blurb: 'Baahubali brain, poora syllabus ek baar mein, teach mode ke saath.',
    vision: false,
    budgets: {
      soulTokens: 1_000,
      threadMemoryTokens: 1_500,
      folderBriefTokens: 240,
      contextTokens: 48_000,
      historyTokens: 96_000,
      maxOutputTokens: 16_000,
    },
  },
}

export const DEFAULT_TIER: TierId = 'medium'
