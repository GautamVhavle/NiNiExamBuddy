// shared/memes.ts, curated memegen.link templates and runtime helpers.
// The AI picks only from these safe, study-relevant templates; the server
// validates the template, exact line count, caption length and memegen URL.
import { stripEmDashes } from './text.ts'

export type MemeTemplate = {
  id: string
  name: string
  lines: 1 | 2 | 3 | 4
  /** Soft per-line character budget so captions stay readable on a phone. */
  lineMax: number
  /** Base image dimensions, used by MemeCard to reserve space before load. */
  width: number
  height: number
  /** Meaning of each line slot, in order. */
  slots: readonly string[]
  /** When this template is the best fit. */
  useWhen: string
}

export const MEME_TEMPLATES = [
  {
    id: 'drake',
    name: 'Drakeposting',
    lines: 2,
    lineMax: 42,
    width: 600,
    height: 839,
    slots: ['thing rejected (top)', 'thing preferred (bottom)'],
    useWhen:
      'compare a weak or wrong study habit with the right one, e.g. ratta vs samajh, distraction vs revision.',
  },
  {
    id: 'db',
    name: 'Distracted Boyfriend',
    lines: 3,
    lineMax: 26,
    width: 900,
    height: 600,
    slots: [
      'the responsible thing being abandoned (left)',
      'the tempted person (middle)',
      'the tempting distraction (right)',
    ],
    useWhen:
      'procrastination or temptation: abandoning something responsible for a distraction.',
  },
  {
    id: 'two-paths',
    name: 'Two Paths',
    lines: 3,
    lineMax: 22,
    width: 600,
    height: 600,
    slots: ['good choice (left path)', 'risky choice (right path)', 'where you end up (bottom)'],
    useWhen: 'two study choices and the late-night consequence, with very short labels.',
  },
  {
    id: 'panik-kalm-panik',
    name: 'Panik Kalm Panik',
    lines: 3,
    lineMax: 32,
    width: 600,
    height: 839,
    slots: ['first panic trigger', 'brief calm realization', 'bigger second panic'],
    useWhen:
      'a solution or numerical step where temporary relief hides a bigger mistake such as units or a trap. Do not repeat Panik or Kalm, they are printed on the image.',
  },
  {
    id: 'gru',
    name: "Gru's Plan",
    lines: 4,
    lineMax: 22,
    width: 936,
    height: 600,
    slots: ['plan step 1', 'plan step 2', 'plan step 3 (the flaw)', 'the same flaw repeated'],
    useWhen:
      'a clever-looking study plan that loops back to the same silly mistake; lines 3 and 4 are usually identical.',
  },
  {
    id: 'gb',
    name: 'Galaxy Brain',
    lines: 4,
    lineMax: 34,
    width: 600,
    height: 848,
    slots: ['normal approach', 'more elaborate approach', 'overcomplicated approach', 'absurd final approach'],
    useWhen:
      'escalating overcomplicated or circular study logic; the joke must clearly stay a joke and never give real bad advice.',
  },
  {
    id: 'buff-doge',
    name: 'Buff Doge vs. Cheems',
    lines: 4,
    lineMax: 24,
    width: 780,
    height: 600,
    slots: [
      'strong side heading (top left)',
      'weak side heading (top right)',
      'strong side detail (bottom left)',
      'weak side detail (bottom right)',
    ],
    useWhen: 'contrast a strong study method with a weak shortcut, or vice versa.',
  },
  {
    id: 'scientist',
    name: "I'm Something of a Scientist Myself",
    lines: 2,
    lineMax: 46,
    width: 1200,
    height: 600,
    slots: ['small action or setup (top)', 'punchline (bottom)'],
    useWhen:
      'the learner connects two familiar things or does a mini derivation and feels like a scientist. The bottom line may use the iconic phrase or a Hinglish twist.',
  },
  {
    id: 'stonks',
    name: 'Stonks',
    lines: 2,
    lineMax: 32,
    width: 854,
    height: 600,
    slots: ['action or investment (top)', 'disproportionate result (bottom)'],
    useWhen: 'a funny disproportionate study outcome, marks graph or return on effort.',
  },
  {
    id: 'success',
    name: 'Success Kid',
    lines: 2,
    lineMax: 40,
    width: 622,
    height: 600,
    slots: ['situation or lucky setup (top)', 'winning outcome (bottom)'],
    useWhen: 'a surprising lucky break or clever win in a question or exam.',
  },
  {
    id: 'facepalm',
    name: 'Facepalm',
    lines: 2,
    lineMax: 38,
    width: 679,
    height: 600,
    slots: ['silly slip (top)', 'facepalm reaction (bottom)'],
    useWhen: 'light teasing of a classic careless slip such as a sign or unit, never the learner’s intelligence.',
  },
  {
    id: 'math-lady',
    name: 'Confused Math Lady',
    lines: 2,
    lineMax: 40,
    width: 918,
    height: 600,
    slots: ['overwhelming problem (top)', 'the confused pile of steps or formulas (bottom)'],
    useWhen: 'a numerical or problem that looks confusing at first glance because many pieces are moving.',
  },
  {
    id: 'cheems',
    name: 'Cheems',
    lines: 2,
    lineMax: 36,
    width: 630,
    height: 600,
    slots: ['small harmless thing (top)', 'unexpectedly big consequence (bottom)'],
    useWhen: 'a tiny doubt or harmless topic that causes unexpectedly huge chaos.',
  },
  {
    id: 'tap-sign',
    name: "Don't Make Me Tap the Sign",
    lines: 1,
    lineMax: 40,
    width: 600,
    height: 887,
    slots: ['short rule or reminder on the sign (at most 8 words)'],
    useWhen: 'the single most important exam rule, unit, sign or mnemonic to hammer into memory.',
  },
  {
    id: 'cmm',
    name: 'Change My Mind',
    lines: 1,
    lineMax: 36,
    width: 754,
    height: 600,
    slots: ['one spicy but defensible study hot-take'],
    useWhen:
      'a bold, true study-strategy hot-take. Do not write Change my mind, it is already printed on the table.',
  },
  {
    id: 'scroll',
    name: 'The Scroll of Truth',
    lines: 1,
    lineMax: 32,
    width: 621,
    height: 600,
    slots: ['short truth or revision reminder'],
    useWhen: 'a simple truth the learner already knows but avoids, like revise daily or solve PYQs.',
  },
  {
    id: 'ackbar',
    name: "It's A Trap!",
    lines: 2,
    lineMax: 38,
    width: 600,
    height: 777,
    slots: ['the mistake or setup (top)', 'trap punchline (bottom)'],
    useWhen:
      "ONLY when the reply's main point is a deceptive exam trap, misleading option, unit trap or exception where the wrong answer looks tempting. Do not use it just because the reply has a Trap heading, a common mistake or a warning; prefer the more specific template for that hook. Bottom line usually lands \"It's a trap!\" or a Hinglish twist.",
  },
  {
    id: 'mordor',
    name: 'One Does Not Simply Walk into Mordor',
    lines: 2,
    lineMax: 40,
    width: 1017,
    height: 600,
    slots: ['"One does not simply" or set-up (top)', 'the hard study task (bottom)'],
    useWhen: 'a topic or exam task that cannot be done without basics or PYQs; pin the iconic line to the exact task.',
  },
  {
    id: 'yoda',
    name: 'Star Wars Yoda',
    lines: 2,
    lineMax: 38,
    width: 600,
    height: 600,
    slots: ['instruction part 1 (Yoda-ish order)', 'instruction part 2 (Yoda-ish order)'],
    useWhen: 'a discipline or study reminder in playful Yoda-style word order; Hinglish Yoda speak is fine.',
  },
  {
    id: 'rollsafe',
    name: 'Roll Safe',
    lines: 2,
    lineMax: 38,
    width: 1072,
    height: 600,
    slots: ['clever-looking premise (top)', 'dumb loophole conclusion (bottom)'],
    useWhen:
      'a harmless study loophole or self-trick joke, e.g. cannot get it wrong if you never attempt it. Clearly a joke, never real bad advice.',
  },
  {
    id: 'fry',
    name: 'Futurama Fry',
    lines: 2,
    lineMax: 38,
    width: 800,
    height: 600,
    slots: ['"Not sure if ..." (top)', '"... or ..." (bottom)'],
    useWhen: 'genuine ambiguity: familiar vs understood, guess vs concept, two similar terms.',
  },
  {
    id: 'harold',
    name: 'Hide the Pain Harold',
    lines: 2,
    lineMax: 40,
    width: 900,
    height: 600,
    slots: ['painful situation (top)', 'smiling-through-it reaction (bottom)'],
    useWhen:
      'relatable exam or syllabus pain while pretending to be fine. Only light everyday hyperbole, never real distress.',
  },
  {
    id: 'fine',
    name: 'This is Fine',
    lines: 2,
    lineMax: 40,
    width: 617,
    height: 600,
    slots: ['chaotic situation (top)', '"This is fine" or Hinglish "Sab theek hai" (bottom)'],
    useWhen:
      'a light exam or syllabus panic joke when the learner is joking. Never when the learner is actually stressed, scared or overwhelmed.',
  },
  {
    id: 'disastergirl',
    name: 'Disaster Girl',
    lines: 2,
    lineMax: 38,
    width: 800,
    height: 600,
    slots: ['chaotic situation (top)', 'smug "just as I planned" payoff (bottom)'],
    useWhen:
      'a predictable self-made study disaster like last-minute start or skipped revision, told with a light smirk.',
  },
  {
    id: 'kombucha',
    name: 'Kombucha Girl',
    lines: 2,
    lineMax: 34,
    width: 898,
    height: 600,
    slots: ['first hesitant or disgusted impression (left)', 'second accepting or loving impression (right)'],
    useWhen: 'a scary or boring subject or method that became interesting after trying it the right way.',
  },
  {
    id: 'both',
    name: 'Why Not Both?',
    lines: 2,
    lineMax: 36,
    width: 600,
    height: 600,
    slots: ['first valid option (top)', 'second valid option with why not both? (bottom)'],
    useWhen: 'two valid study methods that can be combined; both are correct.',
  },
  {
    id: 'bike',
    name: 'Bike Fall',
    lines: 3,
    lineMax: 28,
    width: 600,
    height: 815,
    slots: ['the problem or question (top)', 'the self-sabotage action (middle)', 'the blame or result (bottom)'],
    useWhen:
      'a classic self-sabotage loop such as poor marks after skipping revision, then blaming the teacher or exam. Keep it gentle.',
  },
  {
    id: 'clown',
    name: 'Putting on Clown Makeup',
    lines: 4,
    lineMax: 30,
    width: 600,
    height: 638,
    slots: ['excuse 1', 'excuse 2', 'excuse 3', 'final conclusion'],
    useWhen:
      'escalating procrastination excuses; roast the actions, never the learner. Use sparingly and only for light self-aware moments.',
  },
  {
    id: 'trade',
    name: 'Trade Offer',
    lines: 2,
    lineMax: 26,
    width: 600,
    height: 784,
    slots: ['what the exam takes (left, under I receive)', 'what the learner gets (right, under You receive)'],
    useWhen:
      'a bad exam trade such as a silly mistake in and marks out. Do not repeat the printed I receive or You receive labels.',
  },
  {
    id: 'spiderman',
    name: 'Spider-Man Pointing at Spider-Man',
    lines: 2,
    lineMax: 32,
    width: 838,
    height: 600,
    slots: ['first culprit or thing (left)', 'second culprit or thing (right)'],
    useWhen:
      'two identical or mutually blaming things, such as two mistakes, two unanswered doubts or two lookalike concepts.',
  },
  {
    id: 'gandalf',
    name: 'Confused Gandalf',
    lines: 2,
    lineMax: 38,
    width: 600,
    height: 728,
    slots: ['setup (top)', '"I have no memory of this place" or Hinglish forgetful punchline (bottom)'],
    useWhen: 'having studied a chapter earlier and now remembering nothing; relatable revision amnesia.',
  },
  {
    id: 'yallgot',
    name: "Y'all Got Any More of Them",
    lines: 2,
    lineMax: 38,
    width: 765,
    height: 600,
    slots: ['asking line, usually "Y\'all got any more of them" (top)', 'what you want more of (bottom)'],
    useWhen: 'asking for more practice questions, PYQs or examples of the same concept in a funny craving way.',
  },
  {
    id: 'money',
    name: 'Shut Up and Take My Money!',
    lines: 2,
    lineMax: 36,
    width: 1066,
    height: 600,
    slots: ['"Shut up and" or set-up (top)', 'what you would pay for (bottom)'],
    useWhen:
      'the relatable urge to buy stationery, notes or guides before actually studying, or a shortcut worth paying for.',
  },
  {
    id: 'khaby-lame',
    name: 'Khaby Lame Shrug',
    lines: 2,
    lineMax: 28,
    width: 601,
    height: 600,
    slots: ['overcomplicated problem or claim (top)', 'the simple solution or shrug (bottom)'],
    useWhen: 'a scary-looking problem that becomes simple with one formula or step; it is that simple energy.',
  },
  {
    id: 'michael-scott',
    name: 'Michael Scott No God No',
    lines: 2,
    lineMax: 40,
    width: 1066,
    height: 600,
    slots: ['terrifying exam situation (top)', '"No god no!" or dramatic reaction (bottom)'],
    useWhen: 'a dramatic but light exam moment such as a question from an unread chapter. Never for real fear or stress.',
  },
  {
    id: 'regret',
    name: 'I Immediately Regret This Decision!',
    lines: 2,
    lineMax: 38,
    width: 671,
    height: 600,
    slots: ['the decision or action (top)', 'instant regret reaction (bottom)'],
    useWhen:
      'instantly regretting a study choice such as starting last minute, picking the wrong option or skipping basics.',
  },
  {
    id: 'morpheus',
    name: 'Matrix Morpheus',
    lines: 2,
    lineMax: 40,
    width: 990,
    height: 600,
    slots: ['"What if I told you" set-up (top)', 'the reframe or punchline (bottom)'],
    useWhen: 'reframing a misconception or revealing a surprising truth about a concept.',
  },
  {
    id: 'toohigh',
    name: 'The Rent Is Too Damn High',
    lines: 2,
    lineMax: 38,
    width: 881,
    height: 600,
    slots: ['the thing that is huge (top)', '"Too damn high!" or Hinglish "Bahut zyada hai!" (bottom)'],
    useWhen: 'syllabus, portion or backlog feeling comedically huge; keep it light.',
  },
  {
    id: 'pigeon',
    name: 'Is This a Pigeon?',
    lines: 3,
    lineMax: 24,
    width: 999,
    height: 600,
    slots: ['who is confused (top left)', 'the thing they are looking at (middle)', '"Is this X?" question (bottom)'],
    useWhen: 'mixing up subjects, terms, units or definitions with a silly is-this-X question; labels must be very short.',
  },
  {
    id: 'woman-cat',
    name: 'Woman Yelling at a Cat',
    lines: 2,
    lineMax: 32,
    width: 931,
    height: 600,
    slots: ['the one yelling or lecturing (left)', 'the unbothered one (right)'],
    useWhen:
      'exam, teacher or panic yelling at a calm unbothered learner with one day left; light, never insulting.',
  },
] as const satisfies readonly MemeTemplate[]

const MEME_TEMPLATE_BY_ID = new Map<string, MemeTemplate>(
  MEME_TEMPLATES.map((template) => [template.id, template]),
)

export function getMemeTemplate(id: string): MemeTemplate | undefined {
  return MEME_TEMPLATE_BY_ID.get(id)
}

export function isMemeTemplateId(id: string): boolean {
  return MEME_TEMPLATE_BY_ID.has(id)
}

export const MEME_IMAGE_ORIGIN = 'https://api.memegen.link/images/'

/** Only canonical memegen image URLs rendered by the card (also guards imported backups). */
export function isSafeMemeImageUrl(url: string): boolean {
  return (
    typeof url === 'string' &&
    url.startsWith(MEME_IMAGE_ORIGIN) &&
    url.length <= 500 &&
    !/\s/.test(url)
  )
}

/** Clean one caption line: single line, no angle brackets, no em/en dashes, no doubled spaces. */
export function cleanMemeLine(raw: string): string {
  return stripEmDashes(raw)
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Validates captions against the template: exact line count, non-empty lines, each within lineMax. */
export function cleanMemeLines(
  template: MemeTemplate,
  rawLines: readonly string[],
): string[] | null {
  if (rawLines.length !== template.lines) return null
  const lines: string[] = []
  for (const raw of rawLines) {
    const clean = cleanMemeLine(raw)
    if (clean.length === 0 || clean.length > template.lineMax) return null
    lines.push(clean)
  }
  return lines
}
