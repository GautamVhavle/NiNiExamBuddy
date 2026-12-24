// shared/voices.ts, ElevenLabs voice casting for built-in and custom characters.
// Voice keys are internal preset ids; raw ElevenLabs ids stay in this shared
// map and are resolved server-side so clients never pick arbitrary voices.
// All preset voices are premade ElevenLabs voices that work on the current
// workspace plan; swapping to a library voice later is a one-file change.

export const VOICE_IDS = [
  'cute',
  'sassy',
  'topper',
  'mentor',
  'dadi',
  'chill',
  'dramatic',
  'educator',
] as const

export type VoiceId = (typeof VOICE_IDS)[number]

export type VoiceSettings = {
  stability: number
  similarity_boost: number
  style: number
  use_speaker_boost: boolean
  speed: number
}

/**
 * Runtime TTS model: Flash v2.5 is the lowest-cost ElevenLabs model that
 * handles Hindi/Hinglish. Switch this one constant to upgrade later.
 */
export const VOICE_MODEL_ID = 'eleven_flash_v2_5' as const
export type VoiceModelId = typeof VOICE_MODEL_ID

export type VoicePreset = {
  id: VoiceId
  elevenVoiceId: string
  modelId: VoiceModelId
  voiceSettings: VoiceSettings
  /** Bundled static Hinglish sample (8 s, MP3 128 kbps) for instant previews. */
  sampleSrc: string
}

const SAMPLES = '/assets/voices'

export const VOICE_PRESETS: Record<VoiceId, VoicePreset> = {
  cute: {
    id: 'cute',
    elevenVoiceId: 'cgSgspJ2msm6clMCkdW9', // Jessica, Playful, Bright, Warm
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.35,
      similarity_boost: 0.8,
      style: 0.45,
      use_speaker_boost: true,
      speed: 1.06,
    },
    sampleSrc: `${SAMPLES}/voice-cute.mp3`,
  },
  sassy: {
    id: 'sassy',
    elevenVoiceId: 'FGY2WhTYpPnrIDTdsKH5', // Laura, Enthusiast, Quirky Attitude
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.4,
      similarity_boost: 0.8,
      style: 0.5,
      use_speaker_boost: true,
      speed: 1.05,
    },
    sampleSrc: `${SAMPLES}/voice-sassy.mp3`,
  },
  topper: {
    id: 'topper',
    elevenVoiceId: 'TX3LPaxmHKxFdv7VOQHJ', // Liam, Energetic, Social Media Creator
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.5,
      similarity_boost: 0.8,
      style: 0.3,
      use_speaker_boost: true,
      speed: 1.08,
    },
    sampleSrc: `${SAMPLES}/voice-topper.mp3`,
  },
  mentor: {
    id: 'mentor',
    elevenVoiceId: 'IKne3meq5aSn9XLyUdCD', // Charlie, Deep, Confident, Energetic
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.42,
      similarity_boost: 0.8,
      style: 0.4,
      use_speaker_boost: true,
      speed: 1.05,
    },
    sampleSrc: `${SAMPLES}/voice-mentor.mp3`,
  },
  dadi: {
    id: 'dadi',
    elevenVoiceId: 'XrExE9yKIg1WjnnlVkGX', // Matilda, Knowledgeable, Professional
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.55,
      similarity_boost: 0.8,
      style: 0.35,
      use_speaker_boost: true,
      speed: 0.9,
    },
    sampleSrc: `${SAMPLES}/voice-dadi.mp3`,
  },
  chill: {
    id: 'chill',
    elevenVoiceId: 'bIHbv24MWmeRgasZH58o', // Will, Relaxed Optimist
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.45,
      similarity_boost: 0.8,
      style: 0.25,
      use_speaker_boost: true,
      speed: 1.0,
    },
    sampleSrc: `${SAMPLES}/voice-chill.mp3`,
  },
  dramatic: {
    id: 'dramatic',
    elevenVoiceId: 'JBFqnCBsd6RMkjVDRZzb', // George, Warm, Captivating Storyteller
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.35,
      similarity_boost: 0.8,
      style: 0.55,
      use_speaker_boost: true,
      speed: 1.04,
    },
    sampleSrc: `${SAMPLES}/voice-dramatic.mp3`,
  },
  educator: {
    id: 'educator',
    elevenVoiceId: 'Xb7hH8MSUJpSbSDYk0k2', // Alice, Clear, Engaging Educator
    modelId: VOICE_MODEL_ID,
    voiceSettings: {
      stability: 0.5,
      similarity_boost: 0.8,
      style: 0.25,
      use_speaker_boost: true,
      speed: 0.98,
    },
    sampleSrc: `${SAMPLES}/voice-educator.mp3`,
  },
}

export const DEFAULT_VOICE_ID: VoiceId = 'cute'

/** Built-in character id → default voice preset. */
export const BUILT_IN_VOICE_BY_PERSONA: Record<string, VoiceId> = {
  nini: 'cute',
  'sharma-ji-ka-beta': 'topper',
  'kota-bhaiya': 'mentor',
  dadi: 'dadi',
  'jugaadu-senior': 'chill',
  'filmy-bhai': 'dramatic',
}

/** Bundled character-greeting samples for built-ins (same voice, in character). */
export const BUILT_IN_VOICE_SAMPLE_BY_PERSONA: Record<string, string> = {
  nini: `${SAMPLES}/nini.mp3`,
  'sharma-ji-ka-beta': `${SAMPLES}/sharma-ji-ka-beta.mp3`,
  'kota-bhaiya': `${SAMPLES}/kota-bhaiya.mp3`,
  dadi: `${SAMPLES}/dadi.mp3`,
  'jugaadu-senior': `${SAMPLES}/jugaadu-senior.mp3`,
  'filmy-bhai': `${SAMPLES}/filmy-bhai.mp3`,
}

export function isVoiceId(value: unknown): value is VoiceId {
  return typeof value === 'string' && (VOICE_IDS as readonly string[]).includes(value)
}

/** Resolved voice preset for a persona: explicit custom choice → built-in map → NiNi. */
export function voiceIdForPersona(persona: {
  id?: string
  voiceId?: unknown
}): VoiceId {
  if (isVoiceId(persona.voiceId)) return persona.voiceId
  if (persona.id) {
    const builtIn = BUILT_IN_VOICE_BY_PERSONA[persona.id]
    if (builtIn) return builtIn
  }
  return DEFAULT_VOICE_ID
}

/** Static preview sample: built-in greeting sample, or the preset's generic sample. */
export function personaSampleSrc(persona: {
  id?: string
  voiceId?: unknown
  builtIn?: boolean
}): string {
  if (persona.builtIn && persona.id) {
    const sample = BUILT_IN_VOICE_SAMPLE_BY_PERSONA[persona.id]
    if (sample) return sample
  }
  return VOICE_PRESETS[voiceIdForPersona(persona)].sampleSrc
}
