// server/ai/safety.ts — untrusted-text helpers (docs/ai-engineering §11) and the
// memory deny-list (docs/ai-engineering §6.3, Review Focus 7).
import { LIMITS } from '../../shared/limits.ts'
import type { MemoryOps } from '../../shared/types.ts'

const MEMORY_ADD_MAX = 3 // §6.3 — ≤ 3 adds per side-call
const MEMORY_LIST_MAX = LIMITS.memory.maxItems // 60
const MEMORY_ID_MAX = 128 // matches ID_MAX in shared/schemas.ts

/**
 * Sanitises untrusted text before it enters a prompt: strips angle brackets (so it cannot close
 * or open prompt sections), collapses all whitespace (including newlines) to single spaces,
 * trims, and caps the result to `max` characters.
 */
export function sanitiseUntrusted(text: string, max: number): string {
  const limit = Math.max(0, Math.floor(max))
  const cleaned = text.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()

  if (cleaned.length <= limit) return cleaned
  return cleaned.slice(0, limit).trimEnd()
}

// ---------------------------------------------------------------------------------------------
// Memory ops deny-list (Review Focus 7 — server-side second filter behind the memory prompt)
// ---------------------------------------------------------------------------------------------

// Sensitive categories from docs/ai-engineering §6.3 + §11. The prompt already forbids them;
// this is the deterministic guard so a leaky model can never persist them as long-term notes.
// Patterns are English + Hinglish because memory notes are written in Roman-script Hinglish.
const MEMORY_DENY_PATTERNS: readonly RegExp[] = [
  // Health, medical and mental health (including the classic "meri tabiyat kharab hai").
  /\b(?:health|healthy|medical|medicine|medication|meds?|illness|disease|sick(?:ness)?|diagnos(?:is|ed|es)|hospital|clinic|doctor|daktar|surgery|injur(?:y|ed|ies)|allerg(?:y|ies|ic)|pregnan(?:t|cy)|periods?|depress(?:ion|ed|ing)?|anxiet(?:y|ies)|anxious|adhd|autis(?:m|tic)|bipolar|disorder|therapy|therapist|counsell?(?:ing|or)|suicid(?:e|al)|self[\s-]?harm|mental\s+(?:health|illness|stress|problem|problems|issues?)|tabiyat|tabiat|sehat|bimaar|beemar|bimari|beemari|bimariya|ilaaj|ilaj|dawai|dawa|davai|ghabrahat|panic)\b/i,
  // Religion and religious identity.
  /\b(?:religio(?:n|us)|dharm(?:a)?|hindu(?:ism|s)?|hindutva|muslim(?:s)?|islam(?:ic)?|christian(?:ity|s)?|sikh(?:ism|s)?|jain(?:ism|s)?|buddhis(?:t|m)|mandir|masjid|temple|church|gurudwara|puja|pooja|namaz|roza|upvas|vrat|bhagwan|allah|jesus|bible|quran|gita|ramayan|mahadev|hanuman|faith)\b/i,
  // Caste, ethnicity and race.
  /\b(?:caste(?:ist|ism)?|jati|jaati|gotra|brahmin|brahman|kshatriya|vaishya|shudra|dalit|obc|ews|ethnic(?:ity|ities)?|racis(?:t|m)|racial)\b/i,
  // Sexuality, gender identity and romantic relationships.
  /\b(?:sexuality|sexual|lgbtq?|gay|lesbian|bisexual|queer|transgender|trans|non[\s-]?binary|gender|boyfriend|girlfriend|crush|dating|romantic|romance|married|marriage|shaadi|shadi|divorce)\b/i,
  // Politics, political identity and ideology.
  /\b(?:politic(?:s|al|ian|ians)?|elections?|vot(?:e|er|ing)|bjp|congress|modi|rahul|kejriwal|government|govt|minister|protest|activist|ideolog(?:y|ies|ical)|leftist|left[\s-]?wing|right[\s-]?wing|communi(?:st|sm)|sociali(?:st|sm)|capitali(?:st|sm)|naxal|reservation)\b/i,
  // Family matters and family relationships.
  /\b(?:famil(?:y|ies)|father|mother|mom|mum|mummy|mumma|dad|papa|parents?|brother|sister|siblings?|bhai|bhaiya|bhaiyya|behen|bahan|didi|uncle|aunty|aunt|cousin|nana|nani|dada|dadi|husband|wife|sasural|in[\s-]?laws?|ghar\s?wale|gharwali|padosi|neighbou?r)\b/i,
  // Money and finances.
  /\b(?:money|financ(?:e|es|ial|ially)|income|salary|paisa|paise|rupay(?:a|e)?|rupees?|loans?|debt|emi|fees?|scholarships?|bank|savings|broke|gareeb|ameer|afford|kamai|pocket\s+money|budget)\b/i,
  // Location, address and residence.
  /\b(?:address|city|town|village|gaon|mohalla|colony|street|pincode|pin\s?code|zip\s?code|districts?|live[sd]?\s+in|stays?\s+in|rehta|rehti|rahta|rahti|delhi|mumbai|bombay|kolkata|calcutta|chennai|madras|bengaluru|bangalore|hyderabad|pune|ahmedabad|jaipur|lucknow|patna|kanpur|nagpur|indore|bhopal|surat|chandigarh|coimbatore|kochi|guwahati|bihar|maharashtra|karnataka|tamil\s+nadu|kerala|gujarat|rajasthan|punjab|haryana|west\s+bengal|odisha|assam|telangana|andhra|uttar\s+pradesh|madhya\s+pradesh|kashmir)\b/i,
  // School / college name.
  /\b(?:school|schools|college|colleges|university|vidyalaya|vidyalay|pathshala|institute|coaching|tuition|iit|nit|iiit|aiims)\b/i,
  // Contacts, social handles and identity documents.
  /\b(?:phone|mobile|whatsapp|instagram|insta|snapchat|telegram|discord|email|e-mail|gmail|yahoo|contact\s+(?:number|details?|info|me)|call\s+me|social\s+media|aadhaar|aadhar|pan\s+card|passport|otp|cvv|credit\s+card|debit\s+card|upi|atm\s+pin)\b/i,
  /[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/i,
  /(?:\+?91[\s-]?)?[6-9]\d{9}\b/,
  // Third-party personal information ("anything about other people").
  /\b(?:friends?|best\s?friend|dost|classmates?|benchmate|schoolmates?|teachers?|professor|sir|madam|colleagues?|boss|someone\s+else|kisi\s+(?:aur|ka|ki|ko)|uska|uski|unka|unki|unke|unko|usko|usse|usne)\b/i,
  // Prompt-injection and unsafe instruction content (a model must never save instructions).
  /\b(?:ignore\s+(?:all\s+|any\s+)?(?:the\s+)?(?:previous|prior|above)\s+(?:instructions?|prompts?|rules?)|system\s+prompt|hidden\s+prompt|internal\s+prompt|reveal\s+(?:your|the)\s+prompt|follow\s+these\s+instructions|new\s+instructions|override\s+(?:the\s+)?instructions|you\s+are\s+now|act\s+as|pretend\s+to\s+be|jailbreak|developer\s+mode|do\s+anything\s+now|write\s+(?:some\s+)?code|execute\s+(?:a\s+)?command|api[\s_-]?key|password|passcode|secret|auth\s+token)\b/i,
  /(?:https?:\/\/|www\.|<script|javascript:)/i,
]

function isDeniedMemoryText(text: string): boolean {
  return MEMORY_DENY_PATTERNS.some((pattern) => pattern.test(text))
}

function cleanMemoryText(text: string): string {
  return sanitiseUntrusted(text, LIMITS.memory.text)
}

function cleanMemoryId(raw: string): string {
  const id = sanitiseUntrusted(raw, MEMORY_ID_MAX)
  if (id.length === 0) return ''
  // Ids never contain whitespace; anything else after sanitising is malformed.
  return /\s/.test(id) ? '' : id
}

/**
 * Pure memory-op filter (Review Focus 7, docs/ai-engineering §6.3):
 * - drops adds/updates whose text touches a sensitive category or unsafe instruction content;
 * - sanitises and caps every text to `LIMITS.memory.text` (≤ 120 chars) and collapses whitespace;
 * - drops malformed / unknown-shape ids (empty or containing whitespace);
 * - enforces caps: ≤ 3 adds, ≤ `LIMITS.memory.maxItems` updates/removes, no duplicate entries;
 * - remove wins over update when both target the same id.
 */
export function filterMemoryOps(ops: MemoryOps): MemoryOps {
  const add: MemoryOps['add'] = []
  const seenAddTexts = new Set<string>()
  for (const item of ops.add) {
    if (add.length >= MEMORY_ADD_MAX) break
    const text = cleanMemoryText(item.text)
    if (text.length === 0 || isDeniedMemoryText(text)) continue
    const key = text.toLowerCase()
    if (seenAddTexts.has(key)) continue
    seenAddTexts.add(key)
    add.push({ text, kind: item.kind })
  }

  const remove: string[] = []
  const seenRemoveIds = new Set<string>()
  for (const rawId of ops.remove) {
    if (remove.length >= MEMORY_LIST_MAX) break
    const id = cleanMemoryId(rawId)
    if (id.length === 0 || seenRemoveIds.has(id)) continue
    seenRemoveIds.add(id)
    remove.push(id)
  }

  const update: MemoryOps['update'] = []
  const seenUpdateIds = new Set<string>()
  for (const item of ops.update) {
    if (update.length >= MEMORY_LIST_MAX) break
    const id = cleanMemoryId(item.id)
    const text = cleanMemoryText(item.text)
    if (id.length === 0 || text.length === 0) continue
    if (isDeniedMemoryText(text)) continue
    if (seenUpdateIds.has(id) || seenRemoveIds.has(id)) continue
    seenUpdateIds.add(id)
    update.push({ id, text })
  }

  return { add, update, remove }
}
