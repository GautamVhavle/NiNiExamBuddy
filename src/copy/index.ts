/**
 * NiNiExamBuddy copy deck — every user-visible string lives here
 * (docs/copy-deck.md). Pools are `readonly string[]` with the plain,
 * joke-free line first so Seedha mode can always fall back to `pool[0]`.
 */
export const copy = {
  common: {
    back: 'Wapas',
    mascotAlt: 'NiNi — tera study buddy',
    logoLabel: 'NiNiExamBuddy',
    saved: 'Saved ✓',
  },
  chat: {
    stop: 'Bas kar',
    retry: 'Phir se try kar',
    transcriptLabel: 'Chat ki baatein',
    jumpToLatest: 'Naye message pe jao',
    copyReply: 'Reply copy kar',
    copied: 'Copy ho gaya',
    edit: 'Badal de',
    rewind: 'Yahan tak wapas chal',
    suggestionsHeader: ['Aage kya?', 'Ye bhi pooch sakta hai:'],
    idleNudges: [
      'Kuch aur poochhna hai? Ye try kar:',
      'Kya hua, dimaag ka WiFi disconnect? Ye pooch:',
      'Chup kyun ho gaye? Exam bhi aise hi chup ho jaayega kya?',
      'Scroll karne aaye the, padhne lag gaye. Proud. Ab ye try kar:',
      '{name}, ek aur sawaal aur phir chai break. Deal?',
    ],
    context: {
      low: 'Dimaag fresh hai. Aur pooch.',
      mid: 'Dimaag thoda bhar raha hai. Koi tension nahi, main sambhaal lunga.',
      high: 'Dimaag full! Purani baatein notes mein likh raha hoon taaki kuch na bhoole.',
    },
    markers: {
      compaction: '📒 Purani baatein notes mein likh li — ab dimaag halka hai',
      characterSwitch: '{character} ne class le li hai',
      quizDone: 'Quiz khatam — {score}/{total}. {rankLine}',
      rewind: 'Yahan tak wapas aa gaye. Time travel complete.',
    },
  },
  composer: {
    placeholders: [
      'Apna doubt likh…',
      'Doubt pooch, photo bhej, ya PDF phenk…',
      'Kaunsa chapter aaj villain bana hua hai?',
      '{subject} se darr lagta hai? Yahin likh, saath mein nipatenge.',
      'Question ki photo bhi chalegi. Haan, tedhi wali bhi.',
      'Type kar, judge nahi karunga. Zyada nahi.',
    ],
  },
  thinking: {
    labels: {
      nini: ['Dimaag chal raha hai…', 'Ullu mode on…', 'Notes palat rahi hoon…'],
      'sharma-ji-ka-beta': [
        'Soch raha hoon…',
        'Calculating… obviously correctly',
        'Rank 1 wala dimaag load ho raha hai…',
      ],
      'kota-bhaiya': ['Board pe likh raha hoon…', 'PYQ yaad kar raha hoon…'],
      dadi: ['Chashma dhoondh rahi hoon…', 'Kahani yaad aa rahi hai…'],
      'jugaadu-senior': [
        'Shortcut dhoondh raha hoon…',
        'Seniors ka secret khol raha hoon…',
      ],
      'filmy-bhai': ['Scene set ho raha hai…', 'Lights… camera…'],
    },
    done: ['Soch liya ({s}s)', '{s} second ka gyaan'],
  },
  stamps: {
    labels: {
      ok: 'Samajh aa gaya 😎',
      redo: 'Thoda simple karo 🥲',
      fail: 'Bouncer gaya 💀',
    },
    toasts: {
      gotIt: [
        'Sahi! Concept clear ho gaya.',
        'Ek aur concept ka khatam tata bye bye.',
        'Dekha? Itna bhi mushkil nahi tha.',
        '+5 Dimaag Points. Sharma ji ko mat batana.',
      ],
      lost: [
        'Koi na, ab ekdum shuru se.',
        'Galti concept ki hai, teri nahi.',
        'Rewind kar raha hoon…',
      ],
    },
  },
  memory: {
    saved: '🧠 Yaad rakh liya: {text}',
    undo: 'Bhool ja',
    undone: 'Bhool gaya. Main bhi bhool jaata hoon, exam ke din tere jaise.',
    paused: 'Yaadein band hain. Main goldfish mode mein hoon. 🐟',
    empty: 'Abhi kuch yaad nahi. Thoda baat kar, dost ban jayenge.',
  },
  sidebar: {
    newChat: 'Naya chat',
    search: 'Chats dhoondh…',
    pinnedHeader: 'Dil ke kareeb',
    notebooks: 'Copiyan',
    looseChats: 'Khule panne',
  },
  quiz: {
    launcherTitle: 'Quiz le mera',
    difficulties: {
      aasan: 'Aasan',
      'theek-thaak': 'Theek-thaak',
      'dimaag-hila-de': 'Dimaag hila de',
    },
    correct: [
      'Sahi jawab! Topper vibes.',
      'Ekdum sahi. Sharma ji nervous hain.',
      'Bilkul! Ab ise bhoolna mat.',
    ],
    wrongFirstTry: [
      'Uff, trap mein phas gaya. Ek aur try?',
      'Galat, par confidently galat. Respect. Hint padh.',
      'Close tha. Bahut close. Phir se.',
    ],
    wrongTwice: 'Koi na. Explanation padh, agli baar pakka.',
    hintButton: 'Hint de do',
    hintTaken: 'Hint liya, half points. Imaandari ka zamana hai.',
    reportRanks: {
      backbencher: 'Backbencher Certified',
      average: 'Average Enjoyer',
      topper: 'Topper Material',
      sharma: 'Sharma Ji Ka Beta Level',
    },
    rankLines: [
      'Koi na, ab galtiyon se dosti karte hain.',
      'Theek hai, par aur ho sakta hai.',
      'Bas thoda aur aur tu legend.',
      'Ghar pe frame karwa le ye score.',
    ],
    closeConfirm: 'Quiz beech mein chhod raha hai? Progress chala jayega.',
    closeConfirmYes: 'Haan, chhod',
    closeConfirmNo: 'Nahi, khelna hai',
  },
  progress: {
    pointsTooltip: 'Dimaag Points — padhai ka asli salary',
    streakPlusOne: '🔥 {streak} din ki streak! Chain mat todna.',
    streakBroken: 'Streak toot gayi, koi na. Aaj se naya chapter.',
    dailyGoalMet: 'Aaj ka target done. Ab Netflix guilt-free. 🍿',
    rankUp: 'Promotion! Ab tu {rank} hai.',
  },
  onboarding: {
    intro: 'Oye! Pehle intro ho jaaye? 60 second, promise.',
    privacy:
      'Sab kuch sirf tere device pe save hota hai. Koi signup nahi, koi drama nahi.',
    name: 'Tera naam kya hai? Ya koi cool nickname?',
    address:
      'Tujhe kaise bulaun? (Hinglish grammar ke liye zaroori hai, warna main confuse ho jaata hoon)',
    stage: 'Abhi life ke kis level pe hai?',
    scary: 'Kaunse subjects raat ko sapne mein aate hain? 😱',
    strong: 'Aur kisme tu boss hai?',
    interests: 'Analogies kis duniya se chahiye?',
    roastLabels: [
      'Bilkul seedha 😇',
      'Halki si chutki',
      'Thoda teasing',
      'Normal roast',
      'Tez roast 🌶️',
      'Full roast, dil se pyaar 🔥',
    ],
    skip: 'Baad mein',
    done: 'Intro ho gaya! Ab asli padhai shuru. 🎉',
  },
  settings: {
    helpers: {
      theme: ['Copy ka rang badal.', 'Copy ka rang badal. Marks nahi badlenge, sorry.'],
      fontScale: ['Text ka size badal.', 'Chashma ho toh bada kar le.'],
      motion: [
        'Animations kam ya band karo.',
        'Animations band karni hain? Theek hai, boring insaan.',
      ],
      showReasoning: ['NiNi kya soch raha hai, live dekh.'],
      idleNudges: ['Chup ho jaane pe NiNi tujhe poke karega.'],
      gamification: [
        'Points, streaks aur ranks dikhao.',
        'Points, streaks, ranks. Band kar sakta hai, judge nahi karunga.',
      ],
      copyTone: ['Masti ya seedha — jokes chahiye ya nahi.'],
      memoryEnabled: ['NiNi ko yaad rakhne de.'],
      deleteEverything: ['Sab kuch hamesha ke liye uda dega. Wapas nahi aayega.'],
      deleteConfirmHint: ['Pakka hai toh "haan pakka" likh.'],
    },
  },
  errors: {
    title: 'Kuch atak gaya',
    generic: 'Kuch toh gadbad ho gayi. Phir se try kar, ya page refresh kar de.',
    rateLimit: 'Itne sawaal? Thoda saans le, 1 minute mein phir try kar.',
    upstream: 'Dimaag thoda hang hai. Phir se bhej, ho jayega.',
    timeout: 'Jawab bahut lamba soch liya. Chhota sawaal bhej ya phir try kar.',
    offline: 'Internet gaya. Purane chats padh sakta hai, naye ke liye net chahiye.',
    tooBig: 'File bahut moti hai (max {mb} MB). Chhoti wali bhej.',
    unsupportedFile: 'Ye file meri samajh ke bahar hai. PDF, DOCX, TXT ya photo bhej.',
    storage: 'Browser storage full/blocked hai — chats save nahi ho rahe. Export kar le.',
    imageUnreadable: 'Photo dhundhli hai yaar. Thoda roshni mein, seedha khinch.',
    retry: 'Phir se try kar',
  },
  empty: {
    newChatHeadline: [
      'Kya padhna hai aaj, ya bas scroll karna hai?',
      '{name}, aaj kis chapter ki band bajayein?',
      'Syllabus bada hai, par tu bhi kam nahi.',
    ],
    library: 'Stash khaali hai. PDF daal, main padh lunga — tu chill kar. 📄',
    characters: 'Apna khud ka teacher bana. Gussa kam, mazaa zyada.',
    progress: 'Abhi toh paudha hai. Roz thoda paani (padhai) daal. 🌱',
    searchNoResults: 'Kuch nahi mila. Shayad tune wo chat kabhi kiya hi nahi?',
    notFound: 'Ye page syllabus mein nahi hai. Ghar chal.',
    notFoundCta: 'Ghar chal',
    loading: {
      docExtraction: ['Padh raha hoon… p.{n}/{total}', 'Ye PDF toh lamba hai, ruk…'],
      quizGeneration: [
        'Trap questions bana raha hoon 😈',
        'Options ko confusing bana raha hoon…',
        'Sharma ji se sawaal mangwa raha hoon…',
      ],
      titlePending: 'Naya chat',
      skeletonAria: 'Load ho raha hai',
    },
  },
  toasts: {
    saved: 'Saved ✓',
    copied: 'Copy ho gaya',
    chatDeleted: 'Chat uda diya',
    undo: 'Wapas la',
  },
  time: {
    greetings: {
      morning: ['Good morning, {name}. Chai pe charcha?', 'Subah subah padhai? Kaun ho tum.'],
      afternoon: [
        'Dopahar ka samay hai. Kya padhna hai?',
        'Dopahar ki neend se ladte hue? Respect.',
      ],
      evening: ['Shaam ho gayi. Kya padhna hai?', 'Shaam ho gayi, syllabus abhi bhi wahi hai.'],
      night: ['Raat ka padhai mode.', 'Raat ka padhai mode. Ullu bhi impressed hai. 🦉'],
      lateNight: [
        'Raat ke {time} baje? Chalo padhai karte hain.',
        'Raat ke {time} baje? Ya toh topper ho ya kal exam hai.',
      ],
    },
  },
  easterEggs: {
    emptyMessage: 'Khaali message? Deep. Par main mind-reader nahi hoon.',
    logoTaps: 'Haan haan, main cute hoon. Ab padh.',
    padhaiNahiHogi: 'Hogi. Ek chhota sawaal se shuru kar.',
    firstChatAfter1am: 'Raat ke 1 baje padhai? Sharma ji ka beta bhi so gaya.',
  },
} as const

export type Copy = typeof copy

export { g, pickLine } from './pick'
