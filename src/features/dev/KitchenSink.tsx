import type * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChatStatus, FileUIPart } from 'ai'
import { useChat } from '@ai-sdk/react'
import { createChat } from '@shadcn/helpers/ai-sdk'
import {
  ArrowLeftIcon,
  BellIcon,
  CircleHelpIcon,
  ClipboardPenLineIcon,
  DownloadIcon,
  FolderInputIcon,
  IdCardIcon,
  KeyRoundIcon,
  LibraryIcon,
  LightbulbIcon,
  LogOutIcon,
  MoreHorizontalIcon,
  MoonIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  ScissorsIcon,
  SearchIcon,
  Share2Icon,
  SparklesIcon,
  TicketIcon,
  TrendingUpIcon,
  TypeIcon,
  Trash2Icon,
  UploadIcon,
  UsersIcon,
  WandSparklesIcon,
  XIcon,
} from 'lucide-react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { toast } from 'sonner'
import { LIMITS } from '@shared/limits'
import { BUILT_IN_PERSONAS, DEFAULT_PERSONA_ID } from '@shared/personas'
import { RANKS } from '@shared/progress'
import type {
  AppliedMemoryOps,
  LearnNote,
  LearnProbe,
  Feedback,
  MemoryItem,
  MemoryKind,
  NiniUIMessage,
  PersonaConfig,
  Quiz,
  QuizDifficulty,
  QuizOption,
  QuizQuestion,
  Soul,
  ThemeId,
  TierId,
} from '@shared/types'
import { applyAppearance, applyTheme, resolveTheme, THEMES } from '@/app/theme'
import { Highlight } from '@/components/brand/Highlight'
import { Logo } from '@/components/brand/Logo'
import { Mascot } from '@/components/brand/Mascot'
import { RuledSheet } from '@/components/brand/RuledSheet'
import { Stamp, type StampTone } from '@/components/brand/Stamp'
import { StickyNote } from '@/components/brand/StickyNote'
import { AppFrame } from '@/components/layout/AppFrame'
import { OfflineNotice } from '@/components/experience/OfflineNotice'
import { RouteLoadingScene } from '@/components/experience/RouteLoadingScene'
import { SplashScreen } from '@/components/experience/SplashScreen'
import { ShareCardDialog, ShareCardErrorState } from '@/components/experience/ShareCardDialog'
import { ThemeDoodles } from '@/components/experience/ThemeDoodles'
import { DeskNote } from '@/components/experience/DeskNote'
import { ExamCountdown } from '@/components/experience/ExamCountdown'
import { AuthConfigMissing } from '@/features/auth/AuthConfigMissing'
import { AuthLoading } from '@/features/auth/AuthLoading'
import { LoginCard } from '@/features/auth/LoginCard'
import { EmptyState } from '@/components/layout/EmptyState'
import { ErrorState } from '@/components/layout/ErrorState'
import { PageSection } from '@/components/layout/PageSection'
import { PageShell } from '@/components/layout/PageShell'
import { SettingRow } from '@/components/layout/SettingRow'
import { Badge } from '@/components/ui/badge'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ItemGroup } from '@/components/ui/item'
import { Kbd } from '@/components/ui/kbd'
import {
  Message,
  MessageAvatar,
  MessageFooter,
  MessageHeader,
} from '@/components/ui/message'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from '@/components/ui/sidebar'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace'
import {
  copy,
  pickLine,
  thinkingAsideFor,
  thinkingDoneFor,
  thinkingLabelsFor,
} from '@/copy'
import { NiniCatShowcase } from '@/features/dev/NiniCatShowcase'
import { PersonaPixelShowcase } from '@/features/dev/PersonaPixelShowcase'
import { PixelBuddyShowcase } from '@/features/dev/PixelBuddyShowcase'
import { AppHeader } from '@/features/shell/AppHeader'
import { NotFoundScene } from '@/features/shell/NotFoundRoute'
import { ShortcutsDialog } from '@/features/shell/ShortcutsDialog'
import { ShortcutsListPreview } from '@/features/shell/ShortcutsList'
import { openShortcuts } from '@/stores/shortcuts'
import { AssistantTurn } from '@/features/chat/AssistantTurn'
import { AttachmentChips, DropOverlay } from '@/features/chat/AttachmentChips'
import type { AttachmentDraft, DocumentAttachmentDraft } from '@/features/chat/AttachmentChips'
import { ChatSkeleton } from '@/features/chat/ChatRoute'
import { AttachMenu } from '@/features/chat/AttachMenu'
import { ToolsMenu } from '@/features/chat/ToolsMenu'
import { Composer } from '@/features/chat/Composer'
import { ContextMeter } from '@/features/chat/ContextMeter'
import { ChatEmptyState, OnboardingIntroCard } from '@/features/chat/EmptyState'
import { ChaiBreak, ChaiBreakNote, setChaiBreakQaThreshold } from '@/features/chat/ChaiBreak'
import { ErrorTurn } from '@/features/chat/ErrorTurn'
import { FeedbackStamps } from '@/features/chat/FeedbackStamps'
import { FeedbackBridge } from '@/features/chat/FeedbackBridge'
import type { FeedbackBridgeKind } from '@/features/chat/FeedbackBridge'
import { FloatingNoteArea, FloatingNoteProvider } from '@/features/chat/FloatingNote'
import { IdleNudgeBubble } from '@/features/chat/IdleNudge'
import { NotificationAskNote } from '@/features/chat/NotificationAsk'
import { Markdown } from '@/features/chat/Markdown'
import { MasteryCue } from '@/features/chat/MasteryCue'
import { LearnProbeCard } from '@/features/chat/LearnProbeCard'
import type { LearnProbeSaved } from '@/features/chat/LearnProbeCard'
import { MemeCard } from '@/features/chat/MemeCard'
import { MemoryChip } from '@/features/chat/MemoryChip'
import { LearnBoard, LearnPausedNote } from '@/features/learnings/LearnBoard'
import { MemoryManager } from '@/features/memory/MemoryManager'
import {
  MemoryAddNoteForm,
  MemoryBoard,
  MemoryNoteCard,
  MemoryPausedNote,
} from '@/features/memory/memory-board'
import { MessageList } from '@/features/chat/MessageList'
import { NoticeBadge } from '@/features/chat/NoticeBadge'
import { pickNudge } from '@/features/chat/nudges'
import { ReasoningLine } from '@/features/chat/ReasoningLine'
import { WorkTrace } from '@/features/chat/WorkTrace'
import { SourcesLine } from '@/features/chat/SourcesLine'
import { CheatSheetSheet } from '@/features/studio/CheatSheetViewer'
import {
  ArtifactFrame,
  ArtifactFrameErrorNote,
  ArtifactFrameSkeleton,
} from '@/features/studio/ArtifactFrame'
import {
  ArtifactRepairFailedNote,
  ArtifactRepairProgressNote,
} from '@/features/studio/ArtifactSurface'
import { FlashcardPreview, FlashcardToneStrip } from '@/features/studio/FlashcardPreview'
import {
  FlashcardCardPreview,
  FlashcardCompleteCard,
  FlashcardProgressLegend,
  FlashcardViewer,
} from '@/features/studio/FlashcardViewer'
import {
  StudioViewerActionButton,
  StudioViewerActions,
  StudioViewerHeader,
  studioViewerTitleClass,
} from '@/features/studio/StudioViewerActions'
import { VisualSheet } from '@/features/studio/VisualSheet'
import {
  StudioCreateDialog,
  StudioWorkshopFailureCard,
  StudioWorkshopProgress,
} from '@/features/studio/StudioCreateDialog'
import { StudioFolderDialog } from '@/features/studio/StudioFolderDialog'
import {
  CheatSheetCard,
  FlashcardDeckCard,
  GameCard,
  VisualCard,
} from '@/features/studio/StudioLibraryPages'
import {
  StudioArtifactCover,
  StudioCardSkeleton,
  StudioShelfEmpty,
} from '@/features/studio/StudioArtifactShelf'
import { studioCoverSeed } from '@/features/studio/artifact-meta'
import type { StudioCoverSource } from '@/features/studio/artifact-meta'
import type {
  CheatSheetRecord,
  FlashcardDeckRecord,
  GameRecord,
  StudioFolder,
  StudioKind,
  VisualRecord,
} from '@/lib/db'
import type { SourceDocumentPart } from '@/features/chat/SourcesLine'
import { SuggestionChips } from '@/features/chat/SuggestionChips'
import { ThreadMarker } from '@/features/chat/ThreadMarker'
import { UserTurn } from '@/features/chat/UserTurn'
import {
  MobileCharacterTierPicker,
  PersonaPicker,
} from '@/features/personas/PersonaPicker'
import {
  CharacterCard,
  CharacterCreateCard,
  CharacterCustomEmptyHint,
  CharacterCustomLoadingHint,
  CharacterImportDialog,
} from '@/features/personas/CharactersRoute'
import { CharacterPreview } from '@/features/personas/CharacterPreview'
import {
  PERSONA_AVATAR_PRESETS,
  createBlankPersonaDraft,
  personaToDraft,
  previewPersonaFromDraft,
  validatePersonaDraft,
} from '@/features/personas/character-card'
import type { PersonaDraft } from '@/features/personas/character-card'
import { EditorActionBar } from '@/features/personas/editor/EditorActions'
import { EditorAvatarPicker } from '@/features/personas/editor/EditorAvatarPicker'
import { EditorBuildRoom } from '@/features/personas/editor/EditorBuildRoom'
import { EditorSourceNote } from '@/features/personas/editor/EditorSourceNote'
import { PersonaSummaryCard } from '@/features/personas/editor/PersonaSummaryCard'
import { getSectionStatus } from '@/features/personas/editor/section-status'
import type {
  EditorSectionId,
  EditorSectionStatus,
} from '@/features/personas/editor/section-status'
import { useActivePersona, usePersonas } from '@/features/personas/usePersonas'
import { ChitSlip, ChitsDialog } from '@/features/quiz/ChitsDialog'
import type { ChitKind, ChitUsage } from '@/features/quiz/ChitsDialog'
import {
  BuddyConfiscatedSlip,
  BuddyLauncherPill,
  BuddyWarningCard,
  CheaterBuddy,
} from '@/features/quiz/CheaterBuddy'
import {
  PatrolRibbon,
  PatrolStamp,
  PatrolTeacherPeek,
  PatrolWarningNote,
} from '@/features/quiz/InvigilatorOverlay'
import { QuizErrorNote } from '@/features/quiz/QuizErrorNote'
import { QuizLauncher } from '@/features/quiz/QuizLauncher'
import { QuizConfigForm } from '@/features/quiz/QuizLauncherImpl'
import {
  ExamErrorScreen,
  ExamOmrStrip,
  ExamTimerChip,
  ExamWaitingScreen,
} from '@/features/quiz/QuizPlayRoute'
import { QuizLoadingView } from '@/features/quiz/QuizSheet'
import { QuizQuestionCard } from '@/features/quiz/QuizQuestionCard'
import { QuizReportCard, formatQuizScore } from '@/features/quiz/QuizReportCard'
import { QuizResultScreen } from '@/features/quiz/QuizResultScreen'
import { QuizScoreChip } from '@/features/quiz/QuizScoreChip'
import { emptyQuestionRun } from '@/features/quiz/useQuizRun'
import type { QuizQuestionResult, QuizQuestionRun } from '@/features/quiz/useQuizRun'
import { TierPicker } from '@/features/tiers/TierPicker'
import { ConfirmDialog } from '@/features/settings/ConfirmDialog'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { SavedIndicator, SavedNoticeProvider, useSavedNotice } from '@/features/settings/SavedNotice'
import {
  SettingsHubIndex,
  SettingsHubList,
  useSettingsHub,
} from '@/features/settings/SettingsHub'
import {
  AppearanceLivePreview,
  ThemeCardGrid,
  type ThemeChoice,
} from '@/features/settings/ThemePreviewCard'
import {
  BrowserNotificationsNote,
  ToneSamplePair,
} from '@/features/settings/sections/ChatBehaviour'
import {
  DailyGoalControl,
  ExamDatePreview,
  GoalsSummary,
} from '@/features/settings/sections/Goals'
import { TierShopCards } from '@/features/settings/sections/Levels'
import { ProfileForm } from '@/features/settings/profile-form'
import { AboutCreatorNote } from '@/features/settings/sections/About'
import {
  BackupCard,
  ImportCard,
  KhatraZoneCard,
  PrivacyCard,
  StorageMeterCard,
} from '@/features/settings/data-parts'
import type { ImportSummary } from '@/lib/db'
import { OnboardingFlow } from '@/features/soul/OnboardingFlow'
import { AdmitCard } from '@/features/soul/onboarding/AdmitCard'
import { OnboardingFinale } from '@/features/soul/onboarding/Finale'
import { ResumeHint } from '@/features/soul/onboarding/ResumeHint'
import { createOnboardingDraft } from '@/features/soul/onboarding-steps'
import type { OnboardingDraft, OnboardingStepId } from '@/features/soul/onboarding-steps'
import {
  FolderBriefEditor,
  FolderCover,
  FolderEmptyNote,
  FolderSubfolderCard,
  FolderTabPanel,
  FolderTabsBar,
} from '@/features/folders/FolderWorkspace'
import {
  ChatRow,
  ChatsBulkBar,
  ChatsFilterChips,
  ChatsNoChatsEmpty,
  ChatsNoResultsEmpty,
  ChatsToolbar,
} from '@/features/chats/ChatsParts'
import type { ChatsFolderFilter, ChatsSortKey } from '@/features/chats/ChatsParts'
import { DocCard, DocCardSkeleton } from '@/features/study/DocCard'
import { DeleteDocConfirm, DocPreviewSheet, DocUploadStatus } from '@/features/study/DocSheets'
import { FolderBrowser } from '@/features/study/FolderBrowser'
import { StashPicker } from '@/features/study/StashPicker'
import { StashPaperInbox, StashUploadList } from '@/features/study/StashInbox'
import { StashDeskEmpty, StashDocGroup } from '@/features/study/StashDesk'
import type { UploadItem } from '@/features/study/use-doc-upload'
import { CommandSearch, CommandSearchPreview } from '@/features/shell/CommandSearch'
import { DeleteNotebookDialog, NotebookDialog } from '@/features/shell/NotebookDialog'
import { NotebookGroup } from '@/features/shell/NotebookGroup'
import { MoveToFolderMenu } from '@/features/shell/MoveToFolderMenu'
import { SidebarAccountHeader } from '@/features/shell/SidebarAccountHeader'
import { SidebarSection } from '@/features/shell/SidebarSection'
import { StorageBanner } from '@/features/shell/StorageBanner'
import { ThreadItem } from '@/features/shell/ThreadItem'
import { ThreadRenameInput } from '@/features/shell/ThreadRenameInput'
import { PointsChip } from '@/features/progress/PointsChip'
import { RankBanner } from '@/features/progress/RankBanner'
import { DailyMissionsCard } from '@/features/progress/DailyMissionsCard'
import {
  DailyGoalCard,
  MasteryMap,
  ProgressGamificationOff,
  ProgressHero,
  ProgressNewLearner,
  ProgressPosterButton,
  ProgressSkeleton,
  QuizHistoryEmpty,
  QuizHistoryItem,
  QuizHistorySkeleton,
  RankCard,
  RankLadder,
  StreakBrokenNotice,
  StreakCard,
  TodayCluster,
  buildProgressShareText,
} from '@/features/progress/ProgressRoute'
import { previousDay } from '@/features/progress/record'
import type { DailyMissionState, DayStatus } from '@/features/progress/record'
import { localDay } from '@/lib/repos/progress'
import { localDateKey } from '@/lib/desk'
import type { ConceptRecord, Notebook, QuizRecord, StudyDoc, Thread } from '@/lib/db'
import type { ShareCardPayload } from '@/lib/share-card'
import { useScrollShadows } from '@/hooks/use-scroll-shadows'
import { useScrollChildFlag } from '@/hooks/use-scrolled-flag'
import { presets, useMotionPrefs } from '@/lib/motion'
import { usePlatform } from '@/lib/platform'
import { openCommandSearch } from '@/stores/command-search'
import {
  useSettings,
  type ChatWidth,
  type CopyTone,
  type DailyGoal,
  type Density,
  type FontScale,
  type PaperStyle,
  type SettingsData,
} from '@/stores/settings'

const THEME_LIST = Object.values(THEMES)
const WIDTHS = [360, 390, 768, 1440] as const
type FrameWidth = (typeof WIDTHS)[number]
const SAMPLE_NAME = 'Aarav'

const DEMO_SOUL: Soul = {
  name: SAMPLE_NAME,
  addressAs: 'bhai',
  stage: 'class-11-12-science',
  examGoal: 'JEE',
  strongSubjects: ['Maths'],
  scarySubjects: ['Physics'],
  interests: ['cricket', 'Bollywood'],
  learnStyle: 'analogies',
  hinglish: 'balanced',
  roastLevel: 3,
  updatedAt: 1,
}

const KS_PROFILE_SOUL: Soul = {
  name: SAMPLE_NAME,
  addressAs: 'bhai',
  stage: 'class-11-12-science',
  examGoal: 'JEE 2027',
  examDate: '2027-04',
  strongSubjects: ['Maths'],
  scarySubjects: ['Physics'],
  interests: ['Cricket', 'Bollywood'],
  learnStyle: 'analogies',
  hinglish: 'balanced',
  roastLevel: 3,
  updatedAt: 1,
}

const KS_LONG_PROFILE_SOUL: Soul = {
  name: copy.kitchen.profileLongName,
  addressAs: 'naam',
  stage: 'other-exam',
  examGoal: copy.kitchen.profileLongGoal,
  examDate: '2027-02',
  strongSubjects: ['Quantitative Aptitude', 'Logical Reasoning', copy.kitchen.profileLongSubject],
  scarySubjects: ['Physics', 'Organic Chemistry', copy.kitchen.profileLongSubject],
  interests: ['Cricket', 'Bollywood', copy.kitchen.profileLongInterest],
  learnStyle: 'exam-hacks',
  hinglish: 'hindi-heavy',
  roastLevel: 5,
  updatedAt: 2,
}

const KS_LONG_PROFILE_PERSONA: PersonaConfig = {
  id: 'ks-long-profile-buddy',
  name: copy.kitchen.profileLongBuddyName,
  emoji: '📚',
  tagline: copy.kitchen.profileLongBuddyTagline,
  soul: '',
  sarcasm: 3,
  style: 'analogies',
  analogyWorlds: [],
  catchphrases: [],
  greeting: 'Chalo shuru karein?',
  accent: 0,
  builtIn: false,
}

// ~7 000 chars: past 80% of LIMITS.userTextChars (6 400), still sendable.
const KS_LONG_DRAFT = 'Algebra ka ek tough concept simple words mein samjha de. '.repeat(120)

type KsAdmitPayload = Extract<ShareCardPayload, { kind: 'admit' }>

const KS_ADMIT_PAYLOAD: KsAdmitPayload = {
  kind: 'admit',
  name: SAMPLE_NAME,
  addressLabel: 'Bhai',
  stageLabel: 'Class 11-12 Science',
  buddyName: 'NiNi',
  buddyId: 'nini',
  roastLevel: 3,
  interests: ['cricket', 'Bollywood', 'late-night chai'],
  examGoal: 'JEE 2027',
  examDate: '2027-04',
}

const KS_ADMIT_LONG_PAYLOAD: KsAdmitPayload = {
  kind: 'admit',
  name: 'Aarav Sharma Long Nickname Wala',
  addressLabel: 'Bas naam se',
  stageLabel: 'Koi aur exam (CAT, GATE…)',
  buddyName: 'Filmy Director',
  buddyId: 'filmy-bhai',
  roastLevel: 5,
  interests: ['cricket', 'Bollywood memes', 'late-night chai', 'hostel mess food', 'physics derivations'],
  examGoal: 'CAT 2026 aur final year exams',
  examDate: '2027-02-18',
}

const DEMO_NOTEBOOKS: readonly Notebook[] = [
  {
    id: 'ks-notebook-bio',
    name: 'Biology ke rough notes',
    emoji: '🧬',
    icon: 'dna',
    colorIndex: 2,
    pinned: false,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'ks-notebook-phys',
    name: 'Physics ke dukh',
    emoji: '🔭',
    icon: 'atom',
    colorIndex: 3,
    pinned: false,
    createdAt: 2,
    updatedAt: 2,
  },
]

const KS_THREAD_TIME = Date.now()

const DEMO_THREADS: readonly Thread[] = [
  {
    id: 'ks-thread-1',
    notebookId: 'ks-notebook-bio',
    title: 'Mitosis vs meiosis ka confusion',
    titleStatus: 'done',
    personaId: 'nini',
    tier: 'medium',
    pinned: true,
    userTurns: 4,
    createdAt: 1,
    updatedAt: KS_THREAD_TIME - 22 * 60_000,
  },
  {
    id: 'ks-thread-2',
    notebookId: 'ks-notebook-bio',
    title: 'Photosynthesis samajh na aaye toh',
    titleStatus: 'done',
    personaId: 'nini',
    tier: 'medium',
    pinned: false,
    userTurns: 2,
    createdAt: 1,
    updatedAt: KS_THREAD_TIME - 3 * 3_600_000,
  },
  {
    id: 'ks-thread-3',
    notebookId: null,
    title: 'Naya chat',
    titleStatus: 'pending',
    personaId: 'nini',
    tier: 'medium',
    pinned: false,
    userTurns: 0,
    createdAt: KS_THREAD_TIME,
    updatedAt: KS_THREAD_TIME,
  },
]

const KS_LONG_THREAD: Thread = {
  id: 'ks-thread-long',
  notebookId: null,
  title: 'Thermodynamics ka pehla law, entropy aur free expansion ka poora confusion',
  titleStatus: 'done',
  personaId: 'nini',
  tier: 'medium',
  pinned: false,
  userTurns: 5,
  createdAt: 1,
  updatedAt: KS_THREAD_TIME - 2 * 86_400_000,
}

const KS_PALETTE_TIME = Date.now()

const KS_PALETTE_NOTEBOOKS: readonly Notebook[] = [
  {
    id: 'ks-palette-bio',
    name: 'Biology ke rough notes',
    emoji: '🧬',
    icon: 'dna',
    colorIndex: 2,
    pinned: false,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'ks-palette-phys',
    name: 'Physics ke dukh',
    emoji: '🔭',
    icon: 'atom',
    colorIndex: 3,
    pinned: false,
    createdAt: 2,
    updatedAt: 2,
  },
  {
    id: 'ks-palette-long',
    name: 'Organic Chemistry ke saare reaction mechanisms aur exceptions',
    emoji: '🧪',
    icon: 'flask',
    colorIndex: 4,
    pinned: false,
    createdAt: 3,
    updatedAt: 3,
  },
]

const KS_PALETTE_THREADS: readonly Thread[] = [
  {
    id: 'ks-palette-thread-1',
    notebookId: 'ks-palette-bio',
    title: 'Mitosis vs meiosis ka confusion',
    titleStatus: 'done',
    personaId: 'nini',
    tier: 'medium',
    pinned: true,
    userTurns: 4,
    createdAt: KS_PALETTE_TIME - 3_600_000,
    updatedAt: KS_PALETTE_TIME - 2 * 60_000,
  },
  {
    id: 'ks-palette-thread-2',
    notebookId: 'ks-palette-long',
    title: 'Thermodynamics ka pehla law, entropy aur free expansion ka poora confusion',
    titleStatus: 'done',
    personaId: 'sharma-ji-ka-beta',
    tier: 'medium',
    pinned: false,
    userTurns: 5,
    createdAt: KS_PALETTE_TIME - 86_400_000,
    updatedAt: KS_PALETTE_TIME - 3 * 3_600_000,
  },
  {
    id: 'ks-palette-thread-3',
    notebookId: null,
    title: 'Naya chat',
    titleStatus: 'pending',
    personaId: 'nini',
    tier: 'medium',
    pinned: false,
    userTurns: 0,
    createdAt: KS_PALETTE_TIME - 2 * 86_400_000,
    updatedAt: KS_PALETTE_TIME - 2 * 86_400_000,
  },
  {
    id: 'ks-palette-thread-4',
    notebookId: 'ks-palette-phys',
    title: 'Electrostatics revision: Gauss law ke sawaal',
    titleStatus: 'done',
    personaId: 'kota-bhaiya',
    tier: 'medium',
    pinned: false,
    userTurns: 3,
    createdAt: KS_PALETTE_TIME - 8 * 86_400_000,
    updatedAt: KS_PALETTE_TIME - 8 * 86_400_000,
  },
  {
    id: 'ks-palette-thread-5',
    notebookId: null,
    title: 'Organic reaction mechanisms ka ek page',
    titleStatus: 'done',
    personaId: 'dadi',
    tier: 'medium',
    pinned: false,
    userTurns: 2,
    createdAt: KS_PALETTE_TIME - 20 * 86_400_000,
    updatedAt: KS_PALETTE_TIME - 20 * 86_400_000,
  },
]

const KS_FOLDER_MENU_THREADS: readonly Thread[] = [
  {
    ...DEMO_THREADS[0],
    id: 'ks-menu-thread-1',
    notebookId: 'ks-menu-bio',
  },
  {
    ...DEMO_THREADS[1],
    id: 'ks-menu-thread-2',
    notebookId: 'ks-menu-bio',
  },
]

const KS_FOLDER_MENU_UNFILED: readonly Thread[] = [
  {
    ...DEMO_THREADS[1],
    id: 'ks-menu-thread-unfiled',
    notebookId: null,
    title: 'Organic reaction mechanisms ka ek page',
  },
]

const KS_FOLDER_MENU_NOTEBOOKS: readonly Notebook[] = [
  {
    id: 'ks-menu-bio',
    name: 'Biology ke rough notes',
    emoji: '🧬',
    icon: 'dna',
    colorIndex: 2,
    pinned: false,
    createdAt: 1,
    updatedAt: 1,
  },
  {
    id: 'ks-menu-phys',
    name: 'Physics ke dukh',
    emoji: '🔭',
    icon: 'atom',
    colorIndex: 3,
    pinned: false,
    createdAt: 2,
    updatedAt: 2,
  },
  {
    id: 'ks-menu-phys-newton',
    parentId: 'ks-menu-phys',
    name: 'Newton laws aur friction ke saare traps',
    emoji: '🍎',
    icon: 'rocket',
    colorIndex: 4,
    pinned: false,
    createdAt: 3,
    updatedAt: 3,
  },
  {
    id: 'ks-menu-phys-optics',
    parentId: 'ks-menu-phys',
    name: 'Optics aur ray diagrams',
    emoji: '💡',
    icon: 'bulb',
    colorIndex: 0,
    pinned: false,
    createdAt: 4,
    updatedAt: 4,
  },
  {
    id: 'ks-menu-phys-newton-pyq',
    parentId: 'ks-menu-phys-newton',
    name: 'Newton PYQ 2026 special',
    emoji: '📝',
    icon: 'pencil',
    colorIndex: 5,
    pinned: false,
    createdAt: 5,
    updatedAt: 5,
  },
  {
    id: 'ks-menu-chem',
    name: 'Organic Chemistry ke reaction mechanisms aur exceptions',
    emoji: '🧪',
    icon: 'flask',
    colorIndex: 1,
    pinned: false,
    createdAt: 6,
    updatedAt: 6,
  },
  {
    id: 'ks-menu-maths',
    name: 'Maths formula sheet',
    emoji: '📐',
    icon: 'calculator',
    colorIndex: 6,
    pinned: false,
    createdAt: 7,
    updatedAt: 7,
  },
  {
    id: 'ks-menu-chai',
    name: 'Chai break notes (legacy emoji)',
    emoji: '☕',
    colorIndex: 1,
    pinned: false,
    createdAt: 8,
    updatedAt: 8,
  },
]

const KS_LONG_NOTEBOOK: Notebook = {
  id: 'ks-folder-long',
  name: 'Organic Chemistry mechanisms',
  emoji: '🧪',
  icon: 'flask',
  colorIndex: 4,
  brief: 'JEE Organic: mechanism pehle, phir exceptions. Har sawaal mein ek reaction map.',
  pinned: false,
  createdAt: 1,
  updatedAt: 1,
}

const KS_SIDEBAR_SCROLL_THREADS: readonly Thread[] = [
  { ...DEMO_THREADS[1], id: 'ks-scroll-1', pinned: false },
  KS_LONG_THREAD,
  { ...DEMO_THREADS[1], id: 'ks-scroll-2', title: 'Electrostatics revision: Gauss law ke sawaal' },
  { ...DEMO_THREADS[1], id: 'ks-scroll-3', title: 'Integration by parts, kab kya choose karein' },
  { ...DEMO_THREADS[1], id: 'ks-scroll-4', title: 'Optics ka ray diagram practice' },
  { ...DEMO_THREADS[1], id: 'ks-scroll-5', title: 'Mole concept ke numericals' },
  { ...DEMO_THREADS[1], id: 'ks-scroll-6', title: 'Cell cycle aur mitosis ka quick revision' },
  { ...DEMO_THREADS[1], id: 'ks-scroll-7', title: 'Newton laws ka ek page summary' },
]

const KS_DOC_TIME = Date.parse('2026-12-15T10:00:00+05:30')

const SAMPLE_STUDY_DOCS: readonly StudyDoc[] = [
  {
    id: 'ks-doc-bio',
    notebookId: 'ks-notebook-bio',
    threadId: 'ks-thread-1',
    name: 'bio-notes.pdf',
    kind: 'pdf',
    bytes: 1_482_112,
    pages: 12,
    text: 'Photosynthesis: light reaction thylakoid membrane mein hota hai; Calvin cycle stroma mein chalta hai.',
    needsOcr: false,
    createdAt: KS_DOC_TIME,
  },
  {
    id: 'ks-doc-scan',
    notebookId: null,
    threadId: null,
    name: 'physics-scan.pdf',
    kind: 'pdf',
    bytes: 2_140_000,
    pages: 4,
    text: '',
    needsOcr: true,
    createdAt: KS_DOC_TIME - 86_400_000,
  },
  {
    id: 'ks-doc-chem',
    notebookId: 'ks-notebook-bio',
    threadId: null,
    name: 'chemistry-formulas.txt',
    kind: 'text',
    bytes: 4_120,
    text: 'Mole concept: 1 mole = 6.022 × 10^23 particles. Molarity = moles / litre.',
    needsOcr: false,
    createdAt: KS_DOC_TIME - 172_800_000,
  },
]

const KS_DOC_DOCX: StudyDoc = {
  id: 'ks-doc-docx',
  notebookId: 'ks-notebook-phys',
  threadId: null,
  name: 'thermodynamics-cheatsheet.docx',
  kind: 'docx',
  bytes: 92_000,
  text: 'Zeroth law: thermal equilibrium transitive hota hai. First law: energy conserve hoti hai.',
  needsOcr: false,
  createdAt: KS_DOC_TIME - 3_600_000,
}

const KS_DOC_LONG: StudyDoc = {
  id: 'ks-doc-long',
  notebookId: 'ks-notebook-bio',
  threadId: null,
  name: 'physics-ke-numericals-chapter-4-work-energy-power-board-special-2026.pdf',
  kind: 'pdf',
  bytes: 8_412_000,
  pages: 248,
  text: 'Work = force × displacement. Kinetic energy = ½mv².',
  needsOcr: false,
  createdAt: KS_DOC_TIME - 2_592_000_000,
}

const KS_DOC_PREVIEW_LONG: StudyDoc = {
  ...(SAMPLE_STUDY_DOCS[0] as StudyDoc),
  id: 'ks-doc-preview-long',
  threadId: null,
  name: 'biology-full-syllabus-notes-2026.pdf',
  pages: 96,
  text: Array.from(
    { length: 70 },
    (_, index) =>
      `Line ${index + 1}: Photosynthesis mein light reaction thylakoid membrane mein hota hai aur Calvin cycle stroma mein chalta hai.`,
  ).join('\n'),
}

const KS_STASH_UPLOADS: readonly UploadItem[] = [
  { id: 'ks-upload-queued', name: 'chemistry-notes.pdf', size: 1_482_112, status: 'queued' },
  {
    id: 'ks-upload-pages',
    name: 'physics-ke-numericals-chapter-4-work-energy-power.pdf',
    size: 3_240_000,
    status: 'extracting',
    page: 3,
    total: 12,
  },
  {
    id: 'ks-upload-text',
    name: 'bio-formulas.txt',
    size: 4_120,
    status: 'extracting',
  },
  {
    id: 'ks-upload-saving',
    name: 'thermodynamics-cheatsheet.docx',
    size: 92_000,
    status: 'saving',
  },
  {
    id: 'ks-upload-saved',
    name: 'newton-notes.pdf',
    size: 842_000,
    status: 'saved',
    docId: 'ks-doc-saved',
  },
  {
    id: 'ks-upload-failed',
    name: 'scanned-class-notes.pdf',
    size: 2_140_000,
    status: 'failed',
    error: copy.library.scanned,
  },
  {
    id: 'ks-upload-unsupported',
    name: 'presentation.pptx',
    size: 512_000,
    status: 'failed',
    error: copy.library.unsupported,
  },
]

const SAMPLE_SOURCES: readonly SourceDocumentPart[] = [
  {
    type: 'source-document',
    sourceId: 'S1',
    mediaType: 'text/plain',
    title: 'bio-notes.pdf · p.4',
    filename: 'bio-notes.pdf',
    providerMetadata: {
      nini: {
        snippet:
          'Light reaction thylakoid membrane mein hota hai aur sooraj ki roshni se ATP aur NADPH banta hai.',
        locator: 'p.4',
      },
    },
  },
  {
    type: 'source-document',
    sourceId: 'S2',
    mediaType: 'text/plain',
    title: 'bio-notes.pdf · p.7',
    filename: 'bio-notes.pdf',
    providerMetadata: {
      nini: {
        snippet:
          'Calvin cycle stroma mein chalta hai aur glucose banata hai, roshni ke bina bhi chalta hai.',
        locator: 'p.7',
      },
    },
  },
]

const SAMPLE_LONG_SOURCES: readonly SourceDocumentPart[] = [
  {
    type: 'source-document',
    sourceId: 'S1',
    mediaType: 'text/plain',
    title:
      'physics-chapter-4-work-energy-power-class-11-notes-2026-final.pdf · p.12 · Section 4.3',
    filename:
      'physics-chapter-4-work-energy-power-class-11-notes-2026-final.pdf',
    providerMetadata: {
      nini: {
        snippet:
          'Work-energy theorem kehta hai ki net work kinetic energy ke change ke barabar hota hai, chahe path kaisa bhi ho. Isliye friction wale sawaal mein bhi pehle aur aakhri speed likh ke aage badho.',
        locator: 'p.12 · Section 4.3',
      },
    },
  },
  {
    type: 'source-document',
    sourceId: 'S2',
    mediaType: 'text/plain',
    title: 'physics-chapter-4-formula-sheet.pdf · p.2',
    filename: 'physics-chapter-4-formula-sheet.pdf',
    providerMetadata: {
      nini: {
        snippet: 'W = F s cos θ, aur conservative forces ke liye W = -ΔU.',
        locator: 'p.2',
      },
    },
  },
]

const KS_CITATION_MARKDOWN = [
  'Light reaction mein **ATP** aur NADPH banta hai [S1]. Calvin cycle stroma mein chalta hai [S2].',
  '',
  'Ye ref sources mein nahi hai, literal rehna chahiye: [S9].',
  '',
  'Inline code mein bhi literal: `[S1]`.',
  '',
  '```ts',
  '// [S1] code fence ke andar literal rehta hai',
  'const cite = "[S2]"',
  '```',
].join('\n')

const KS_RICH_MARKDOWN = [
  'Chalo **photosynthesis** ko ek hi rough copy page pe khatam karte hain [S1]. Pehle ek line mein: plant apna khana khud banata hai, aur humne 10 saal se usi pe marks kamaye hain.',
  '',
  '## Seedhi baat',
  '',
  'Light reaction mein sooraj ki energy **ATP** aur NADPH mein pack hoti hai, phir Calvin cycle usse glucose banata hai. Sooraj ke bina kyun nahi chalta, woh neeche notebook note mein likha hai.',
  '',
  '### Breakdown',
  '',
  '1. **Light reaction** thylakoid membrane mein hota hai, paani todta hai aur oxygen chhodta hai.',
  '2. Calvin cycle stroma mein chalta hai, carbon dioxide ko glucose mein badalta hai.',
  '3. Din mein dono saath chalte hain, raat mein sirf breathing wala scene rehta hai.',
  '',
  '- Paani ki jagah: thylakoid',
  '- Carbon ki jagah: stroma',
  '- Result: glucose, jo exam mein kabhi seedha nahi poochha jaata',
  '',
  '> **Exam trap:** Calvin cycle ko "dark reaction" bol ke raat wala samajh lena. Ye light ke bina bhi chalta hai, par din mein hi hota hai.',
  '',
  '> **Yaad rakh:** Pehle floodlight, phir kitchen. Light reaction light todta hai, Calvin cycle food banata hai.',
  '',
  '---',
  '',
  '### Mini example',
  '',
  '| Step | Kahan hota hai | Kya banta hai | Kya chahiye |',
  '| --- | --- | --- | --- |',
  '| Light reaction | Thylakoid membrane | ATP + NADPH | Light aur paani |',
  '| Calvin cycle | Stroma | Glucose | Carbon dioxide aur ATP |',
  '| Dono milke | Chloroplast | Plant ka lunch | Thoda dhyaan |',
  '',
  'Display math ka dhamaka:',
  '',
  '$$',
  '\\text{6CO}_2 + 6\\text{H}_2\\text{O} \\xrightarrow{\\text{light}} \\text{C}_6\\text{H}_{12}\\text{O}_6 + 6\\text{O}_2',
  '$$',
  '',
  'Yaad rakhne ka code version:',
  '',
  '```ts',
  '// [S1] code fence ke andar citation literal rehta hai',
  'export function glucose(light: boolean, water: number): number {',
  '  return light && water > 0 ? 1 : 0',
  '}',
  '```',
  '',
  '```mermaid',
  'graph LR',
  '  A[Sooraj] --> B[Light reaction]',
  '  B --> C[Calvin cycle]',
  '  C --> D[Glucose]',
  '```',
  '',
  'Inline code mein `[S1]` literal rehta hai aur real citation yahan aata hai [S2]. Video ya diagram dekhna ho toh [NASA ki page](https://science.nasa.gov) khol le.',
  '',
  '![Photosynthesis ka diagram](/assets/apple-touch-icon.png)',
  '',
  '<details>',
  '<summary>Check question ka jawab dekho</summary>',
  '',
  'Light reaction thylakoid mein hota hai aur Calvin cycle stroma mein. Dono chloroplast ke andar chalte hain.',
  '',
  '</details>',
  '',
  'Aur ek lamba line test, taaki wrapping aur measure dono theek dikhein: agar exam mein photosynthesis ka diagram banane ko bole aur naam bhool jaye, toh pehle light reaction wale side pe sooraj banao, phir Calvin cycle wale side pe glucose ka box, aur beech mein ATP aur NADPH ka arrow, bas itna hi kaafi hai.',
].join('\n')

const closestWidth = (): FrameWidth => {
  if (typeof window === 'undefined') return 1440
  const vw = window.innerWidth
  return WIDTHS.reduce(
    (best, current) => (Math.abs(current - vw) < Math.abs(best - vw) ? current : best),
    WIDTHS[0],
  )
}

type CopySample = {
  label: string
  pool: readonly string[]
  key: string
  vars?: Record<string, string | undefined>
}

const KS_STUDIO_CHEAT: CheatSheetRecord = {
  id: 'ks-cheat',
  folderId: null,
  title: 'Newton ke Laws: Chit Pack',
  topic: 'Newton Laws',
  prompt: 'Newton laws chit pack',
  personaId: 'nini',
  model: 'auto',
  device: 'desktop',
  createdAt: 1,
  updatedAt: 1,
  data: {
    title: 'Newton ke Laws: Chit Pack',
    topic: 'Newton Laws',
    hook: 'Force nahi, inertia ka khel hai. Jo chal raha hai wo chalega.',
    metaphor: 'Cricket: ball ki speed aur bat ka force, dono alag kahani.',
    sections: [
      {
        heading: 'First Law',
        badge: 'Inertia',
        points: ['Object apni state tab tak rakhta hai jab tak net force na lage.'],
      },
      {
        heading: 'Second Law',
        badge: 'F=ma',
        points: ['Acceleration net force ke direct proportional hoti hai.'],
      },
    ],
    formulas: [{ name: 'Second law', formula: 'F = m a', note: 'Net force lena hai.' }],
    mnemonics: ['FAM: Force divide Mass = Acceleration.'],
    examples: [
      {
        prompt: '5 kg block pe 20 N force lage toh a?',
        steps: ['a = F / m', 'a = 20 / 5'],
        answer: '4 m/s^2',
      },
    ],
    traps: ['Mass aur weight ko same mat samajh.'],
    quickRecall: ['F = m a', 'W = m g'],
  },
}

const KS_STUDIO_VISUAL: VisualRecord = {
  id: 'ks-visual',
  folderId: null,
  title: 'Newton Laws: One Page',
  topic: 'Newton Laws',
  mode: 'nini',
  prompt: 'Newton laws one page',
  personaId: 'nini',
  model: 'auto',
  device: 'desktop',
  createdAt: 1,
  updatedAt: 1,
  data: {
    title: 'Newton Laws: One Page',
    subtitle: 'Force, inertia aur momentum ek nazar mein',
    topic: 'Newton Laws',
    bigIdea:
      'Object rest ya motion mein tab tak rehta hai jab tak net external force na lage.',
    sections: [
      { heading: 'Inertia', points: ['Rest pe object rest pe rehta hai.', 'Mass = inertia.'] },
      { heading: 'Second Law', points: ['F = m a net force se.', 'Double mass = aadha a.'] },
    ],
    flow: [
      { label: 'Force lagao', detail: 'Net force identify karo' },
      { label: 'Acceleration aayega', detail: 'a = F / m' },
    ],
    formulas: [{ name: 'Second law', formula: 'F = m a', note: 'Net force ke liye.' }],
    example: {
      question: '2 kg ball pe 10 N force?',
      steps: ['a = 10 / 2'],
      answer: '5 m/s^2',
    },
    memoryHook: 'FAM: Force divide Mass = Acceleration.',
    traps: ['Weight ko mass mat samajh.'],
    quickRecall: ['F = m a', 'W = m g'],
    takeaway: 'Net force dhoondho, motion samjho.',
  },
}

const KS_FLASHCARD: FlashcardDeckRecord = {
  id: 'ks-flashcard',
  folderId: null,
  title: 'Newton Laws: Flip Deck',
  topic: 'Newton Laws',
  description: 'Inertia se action-reaction tak, ek flip mein revise karo.',
  prompt: 'Newton laws ke flashcards',
  personaId: 'nini',
  model: 'auto',
  device: 'desktop',
  sourceThreadId: null,
  createdAt: 1,
  updatedAt: 1,
  cards: [
    { question: 'Newton ka first law kya kehta hai?', answer: 'Object apni rest ya uniform motion ki state tab tak rakhta hai jab tak net external force na lage. Isko **inertia** ka law bhi kehte hain.', tag: 'Law', hint: 'Bas ka seatbelt socho.' },
    { question: 'Second law ka formula?', answer: '`F = m a`. Net force mass aur acceleration ke product ke barabar hota hai, direction force ki hogi.', tag: 'Formula' },
    { question: 'Third law ka classic example?', answer: 'Har action ka equal aur opposite reaction hota hai. Rocket gases ko neeche phenkta hai, gases rocket ko upar dhakelte hain.', tag: 'Example', hint: 'Dono forces alag bodies par lagti hain.' },
    { question: 'Mass aur weight mein farq?', answer: 'Mass matter ki quantity hai (kg), weight gravitational force hai (`W = m g`, newton mein).', tag: 'Trap' },
  ],
}

const KS_FLASHCARD_FOLDER: StudioFolder = {
  id: 'ks-folder-newton-deck',
  kind: 'flashcard',
  parentId: null,
  name: 'Physics: Newton Laws aur Motion',
  emoji: '🚀',
  icon: 'rocket',
  colorIndex: 1,
  createdAt: Date.parse('2026-12-09T10:00:00+05:30'),
  updatedAt: Date.parse('2026-12-09T10:00:00+05:30'),
}

const KS_FLASHCARD_LONG: FlashcardDeckRecord = {
  ...KS_FLASHCARD,
  id: 'ks-flashcard-electrochemistry-long',
  folderId: 'ks-folder-newton-deck',
  title:
    'Electrochemistry ke saare formulas, cells aur Faraday ke laws ka full revision flip deck poora concept ek hi baar mein',
  topic:
    'Class 12 Chemistry · Electrochemistry · Electrolysis, products aur applications',
  updatedAt: Date.parse('2026-12-19T10:00:00+05:30'),
  cards: [
    {
      question:
        'Electrolysis mein anode aur cathode pe kya hota hai, aur oxidation reduction ka rishta kya hai?',
      answer: 'Anode pe oxidation, cathode pe reduction.',
      tag: 'Concept',
      hint: 'AN OX aur RED CAT yaad rakh.',
    },
    ...KS_FLASHCARD.cards.slice(1),
  ],
}

const KS_FLASHCARD_EMPTY: FlashcardDeckRecord = {
  ...KS_FLASHCARD,
  id: 'ks-flashcard-empty',
  folderId: null,
  title: 'Chemistry Quickies',
  topic: 'Chemistry',
  cards: [],
}

const KS_STUDIO_FOLDER: StudioFolder = {
  id: 'ks-folder-force',
  kind: 'game',
  parentId: null,
  name: 'Class 10 Physics: Force aur Motion',
  emoji: '🧲',
  icon: 'bolt',
  colorIndex: 1,
  createdAt: Date.parse('2026-12-09T10:00:00+05:30'),
  updatedAt: Date.parse('2026-12-09T10:00:00+05:30'),
}

const KS_STUDIO_GAME: GameRecord = {
  id: 'ks-game-newton',
  folderId: 'ks-folder-force',
  title: 'Newton ke Laws: Cricket Blaster',
  topic: 'Newton Laws',
  description: 'Ball se force choose karo aur wickets girao: teen laws ek over mein.',
  howToPlay: ['Force choose karo', 'Ball launch karo', 'Wicket girao'],
  explanation: 'Force, mass aur acceleration ka rishta khel ke samjho.',
  html: '<!doctype html><html><body>kitchen sink preview</body></html>',
  meta: {
    title: 'Newton ke Laws: Cricket Blaster',
    topic: 'Newton Laws',
    description: 'Ball se force choose karo aur wickets girao: teen laws ek over mein.',
    mechanic: 'aim & launch',
    artStyle: 'neon arcade',
  },
  prompt: 'Newton laws pe cricket wala game banao',
  personaId: 'nini',
  personaName: 'NiNi',
  personaEmoji: '🐱',
  model: 'auto',
  device: 'mobile',
  revisions: 2,
  createdAt: Date.parse('2026-12-10T10:00:00+05:30'),
  updatedAt: Date.parse('2026-12-15T10:00:00+05:30'),
}

const KS_STUDIO_CHEAT_HTML: CheatSheetRecord = {
  id: 'ks-cheat-html',
  folderId: 'ks-folder-force',
  title: 'Photosynthesis: Light Reaction ka Chit Pack',
  topic: 'Photosynthesis',
  html: '<!doctype html><html><body>kitchen sink preview</body></html>',
  meta: {
    title: 'Photosynthesis: Light Reaction ka Chit Pack',
    topic: 'Photosynthesis',
    description: 'Thylakoid, stroma aur electron chain ka ek page revision.',
    artStyle: 'clean chalk diagrams',
  },
  prompt: 'Photosynthesis ke chit notes banao',
  personaId: 'nini',
  model: 'auto',
  device: 'desktop',
  createdAt: Date.parse('2026-12-11T10:00:00+05:30'),
  updatedAt: Date.parse('2026-12-16T10:00:00+05:30'),
}

const KS_STUDIO_VISUAL_HTML: VisualRecord = {
  id: 'ks-visual-html',
  folderId: null,
  title: 'Human Heart: Blood Flow Poster',
  topic: 'Circulatory System',
  mode: 'nini',
  html: '<!doctype html><html><body>kitchen sink preview</body></html>',
  meta: {
    title: 'Human Heart: Blood Flow Poster',
    topic: 'Circulatory System',
    description: 'Arteries, veins aur valves ka one-page flow.',
    artStyle: 'neon poster',
  },
  prompt: 'Human heart ka flow poster banao',
  personaId: 'nini',
  model: 'auto',
  device: 'desktop',
  createdAt: Date.parse('2026-12-12T10:00:00+05:30'),
  updatedAt: Date.parse('2026-12-17T10:00:00+05:30'),
}

const KS_STUDIO_GAME_LONG: GameRecord = {
  ...KS_STUDIO_GAME,
  id: 'ks-game-electricity-long',
  title:
    'Electricity ke saare formulas, circuits aur Ohm ke laws ka full revision game poora concept ek hi baar mein',
  topic:
    'Class 10 Science · Electricity · Current, potential difference, resistance aur power ka mixed practice set',
  description:
    'Is game mein bulb, resistor aur switch ko jodkar current nikalo. Har level pe naya circuit, aur galat answer pe asli formula se hint milta hai.',
  meta: {
    title: 'Electricity full revision game',
    topic: 'Electricity',
    description: 'Circuits, Ohm law aur power ka timed practice.',
    mechanic: 'drag aur drop circuit builder with timed rounds',
    artStyle: 'retro chalkboard lab notebook',
  },
  revisions: 4,
  updatedAt: Date.parse('2026-12-18T10:00:00+05:30'),
}

const KS_STUDIO_VISUAL_LONG: VisualRecord = {
  ...KS_STUDIO_VISUAL_HTML,
  id: 'ks-visual-electrolysis-long',
  folderId: 'ks-folder-force',
  title:
    'Electrolysis aur Faraday ke laws: poora chapter ek single one-page revision poster mein',
  topic:
    'Class 12 Chemistry · Electrochemistry · Electrolysis, products aur applications',
  meta: {
    title: 'Electrolysis aur Faraday ke laws',
    topic: 'Electrochemistry',
    description:
      'Anode, cathode, products aur Faraday ke dono laws ka flow diagram ek hi page pe.',
    artStyle: 'vintage lab chart',
  },
  updatedAt: Date.parse('2026-12-19T10:00:00+05:30'),
}

const KS_GAME_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:system-ui;background:#fff3c4;color:#1f2937}button{min-height:48px;padding:0 18px;border:2px solid #1f2937;border-radius:12px;background:#a5f3fc;font-weight:700;font-size:16px;box-shadow:3px 3px 0 #1f2937}button:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #1f2937}</style></head><body><main style="text-align:center"><p id="s" style="font-family:monospace;font-weight:700">Runs: 0</p><button id="b">Hit</button></main><script>let n=0;document.getElementById('b').addEventListener('click',()=>{n+=1;document.getElementById('s').textContent='Runs: '+n;});</script></body></html>`

const COPY_SAMPLES: readonly CopySample[] = [
  {
    label: 'Composer placeholder',
    pool: [copy.composer.placeholders.ask],
    key: 'ks-composer',
    vars: { name: 'NiNi' },
  },
  { label: 'Thinking (NiNi)', pool: copy.thinking.labels.nini, key: 'ks-thinking' },
  {
    label: 'Idle nudge',
    pool: copy.chat.idleNudges,
    key: 'ks-nudge',
    vars: { name: SAMPLE_NAME },
  },
  { label: 'Suggestions header', pool: copy.chat.suggestionsHeader, key: 'ks-suggestions' },
  { label: 'Quiz correct', pool: copy.quiz.correct, key: 'ks-quiz-correct' },
  { label: 'Quiz wrong (first try)', pool: copy.quiz.wrongFirstTry, key: 'ks-quiz-wrong' },
  {
    label: 'Welcome headline',
    pool: [
      copy.empty.welcome.namedHeadline,
      copy.empty.welcome.generalHeadline,
      copy.empty.welcome.goalHeadline,
    ],
    key: 'ks-empty-headline',
    vars: { name: SAMPLE_NAME, goal: 'NEET 2027' },
  },
  { label: 'Settings · Motion', pool: copy.settings.helpers.motion, key: 'ks-settings-motion' },
  { label: 'Stamps · got it toast', pool: copy.stamps.toasts.gotIt, key: 'ks-got-it' },
  {
    label: 'Doc extraction',
    pool: copy.empty.loading.docExtraction,
    key: 'ks-extract',
    vars: { n: '2', total: '8' },
  },
]

function ToolbarGroup({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="font-hand text-xs font-bold text-muted-foreground">{label}</span>
      {children}
    </div>
  )
}

const KS_TIME = Date.parse('2026-12-15T10:00:00+05:30')

const KS_LONG_REASONING = [
  'Pehle main soch rahi hoon ki photosynthesis ko kaise todun taaki ekdum simple lage.',
  'Light reaction thylakoid mein hota hai, Calvin cycle stroma mein, dono ko ek kahani banani hogi.',
  'Formula wale hisse mein $$E = h\\nu$$ aur area ka display equation dikhana hai, phir ek TS function aur mermaid diagram.',
  'Table mein step, jagah aur output teen columns rakhungi, aur notice chips bhi isi turn mein dikhenge.',
  'Last mein ek lamba bina-space string bhi daalungi taaki page sideways na scroll kare.',
].join(' ')

const KS_UNBROKEN = 'x'.repeat(2000)

const KS_BIG_ANSWER = [
  'Chalo **photosynthesis** ko teen simple steps mein karte hain [S1].',
  '',
  'Pehle light reaction: sooraj ki roshni se energy milti hai, $$E = h\\nu$$. Pura formula:',
  '',
  '$$',
  '\\text{Area} = \\pi r^2 \\quad \\text{aur} \\quad a^2 + b^2 = c^2',
  '$$',
  '',
  '| Step | Kahan hota hai | Kya banta hai | Notes |',
  '| --- | --- | --- | --- |',
  '| Light reaction | Thylakoid membrane | ATP + NADPH | Sooraj ki roshni chahiye |',
  '| Calvin cycle | Stroma | Glucose | Ye dark mein bhi chalta hai |',
  '',
  '```ts',
  '// [S1] code fence ke andar literal rehta hai',
  'export function energy(h: number, nu: number): number {',
  '  return h * nu',
  '}',
  '```',
  '',
  '```mermaid',
  'graph LR',
  '  A[Sooraj] --> B[Light reaction]',
  '  B --> C[Calvin cycle]',
  '  C --> D[Glucose]',
  '```',
  '',
  'Thodi aur detail chahiye toh [NASA ki photosynthesis page](https://science.nasa.gov) khol le.',
  '',
  'Ye raha ek 2 000-char bina space wala string, page kabhi sideways scroll nahi karega:',
  '',
  KS_UNBROKEN,
].join('\n')

const KS_LIVE_REASONING = [
  'Ab quadratic ka discriminant samjhane wali hoon.',
  'Pehle formula yaad karni hogi: $$D = b^2 - 4ac$$.',
  'Phir TS function likhungi jisme teen cases hain, real, double aur complex.',
  'Code fence band hone tak copy button disabled rakhna hai, uske baad hi copy allowed.',
  'Aakhir mein ek chhoti table bhi dikhani hai taaki dono cases compare ho sakein.',
  'Table aur math dono ko mobile width pe bhi fit rehna chahiye bina page scroll ke.',
].join(' ')

const KS_LIVE_ANSWER = [
  'Chalo **discriminant** ko TS code mein likhte hain. Inline math: $$D = b^2 - 4ac$$',
  '',
  '```ts',
  'export type Roots = { kind: \'real\' | \'double\' | \'complex\'; values: number[] }',
  '',
  'export function roots(a: number, b: number, c: number): Roots {',
  '  if (a === 0) {',
  "    throw new Error('a zero nahi ho sakta')",
  '  }',
  '  const d = b * b - 4 * a * c',
  '  if (d > 0) {',
  '    const sq = Math.sqrt(d)',
  "    return { kind: 'real', values: [(-b + sq) / (2 * a), (-b - sq) / (2 * a)] }",
  '  }',
  '  if (d === 0) {',
  "    return { kind: 'double', values: [-b / (2 * a)] }",
  '  }',
  "  return { kind: 'complex', values: [-b / (2 * a)] }",
  '}',
  '```',
  '',
  'Aur ek chhoti table:',
  '',
  '| Case | Discriminant | Roots |',
  '| --- | --- | --- |',
  '| Real | $$D > 0$$ | Do alag roots |',
  '| Double | $$D = 0$$ | Ek hi root |',
].join('\n')

const ksChat = createChat<NiniUIMessage>({
  messageIdPrefix: 'ks-msg',
  sourceIdPrefix: 'ks-src',
  now: new Date(KS_TIME),
})
  .user('Is diagram wale topic ko samjha de, formula, table, code aur diagram ke saath.', {
    metadata: {
      createdAt: KS_TIME,
      attachments: [{ docId: 'ks-doc-bio', name: 'bio-notes.pdf', kind: 'pdf', pages: 12 }],
    },
    files: [
      {
        mediaType: 'image/svg+xml',
        url: '/favicon.svg',
        filename: 'bio-photo.svg',
      },
    ],
  })
  .assistant(
    ({ writer }) => {
      writer.reasoning(KS_LONG_REASONING, { mode: 'instant' })
      writer.sourceDocument({
        sourceId: 'S1',
        title: 'bio-notes.pdf · p.4',
        mediaType: 'text/plain',
        filename: 'bio-notes.pdf',
        providerMetadata: {
          nini: {
            snippet:
              'Light reaction thylakoid membrane mein hota hai aur sooraj ki roshni se ATP aur NADPH banta hai.',
            locator: 'p.4',
          },
        },
      })
      writer.sourceDocument({
        sourceId: 'S2',
        title: 'bio-notes.pdf · p.7',
        mediaType: 'text/plain',
        filename: 'bio-notes.pdf',
        providerMetadata: {
          nini: {
            snippet:
              'Calvin cycle stroma mein chalta hai aur glucose banata hai, roshni ke bina bhi chalta hai.',
            locator: 'p.7',
          },
        },
      })
      writer.data({
        type: 'data-notice',
        data: { kind: 'tier-fallback', text: copy.notices['tier-fallback'] },
      })
      writer.data({
        type: 'data-notice',
        data: { kind: 'context-trimmed', text: copy.notices['context-trimmed'] },
      })
      writer.text(KS_BIG_ANSWER, { mode: 'instant' })
    },
    {
      metadata: {
        createdAt: KS_TIME + 1200,
        personaId: 'nini',
        reasoningMs: 4200,
        memoryIds: ['ks-mem-1', 'ks-mem-2'],
      },
    },
  )
  .user('Ek chhota follow-up bhi de?', { metadata: { createdAt: KS_TIME + 5000 } })
  .assistant(
    ({ writer }) => {
      writer.text(
        'Light reaction mein **photosystem II** pehle paani todta hai aur oxygen nikalti hai…',
        { mode: 'instant' },
      )
    },
    { metadata: { createdAt: KS_TIME + 5600, personaId: 'nini', interrupted: true } },
  )
  .user('Ab streaming wala turn chala, TS code ka copy pehle lock rakhna.', {
    metadata: { createdAt: KS_TIME + 9000 },
  })
  .assistant(
    ({ writer }) => {
      writer.reasoning(KS_LIVE_REASONING, { delayMs: 12 })
      writer.sourceDocument({
        sourceId: 'S3',
        title: 'maths-notes.pdf · p.2',
        mediaType: 'text/plain',
        filename: 'maths-notes.pdf',
        providerMetadata: {
          nini: {
            snippet: 'Quadratic ka discriminant $$D = b^2 - 4ac$$ roots ka nature decide karta hai.',
            locator: 'p.2',
          },
        },
      })
      writer.sleep(150)
      writer.text(KS_LIVE_ANSWER, { delayMs: 25 })
    },
    { metadata: { createdAt: KS_TIME + 9500, personaId: 'nini', reasoningMs: 3200 } },
  )
  .user('Ab error wala turn chala de.', { metadata: { createdAt: KS_TIME + 14000 } })
  .error(copy.errors.upstream)

function messageText(message: NiniUIMessage): string {
  return message.parts
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
}

function ScriptedChatDemo() {
  const initialMessages = useMemo(() => ksChat.get(4), [])
  const transport = useMemo(() => ksChat.transport({ delayMs: 18 }), [])
  const { messages, sendMessage, regenerate, status, error, stop, setMessages, clearError } =
    useChat<NiniUIMessage>({
      messages: initialMessages,
      transport,
    })
  const [edited, setEdited] = useState('')
  const busy = status === 'submitted' || status === 'streaming'
  const nextMessage = ksChat.next(messages)


  const handleRegenerate = useCallback(
    (messageId: string) => {
      void regenerate({ messageId })
    },
    [regenerate],
  )

  const handleEdit = useCallback((message: NiniUIMessage) => {
    setEdited(messageText(message))
  }, [])

  const handleReset = () => {
    clearError()
    setMessages(initialMessages)
    setEdited('')
  }

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={!nextMessage || busy}
          onClick={() => {
            if (nextMessage) void sendMessage(nextMessage)
          }}
        >
          {nextMessage ? copy.kitchen.nextTurn : copy.kitchen.done}
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          disabled={busy}
          onClick={handleReset}
        >
          {copy.kitchen.reset}
        </Button>
        {busy ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            onClick={() => {
              void stop()
            }}
          >
            {copy.chat.stop}
          </Button>
        ) : null}
        {busy ? (
          <span className="font-hand text-xs text-muted-foreground">{copy.kitchen.busy}</span>
        ) : null}
      </div>

      {edited ? (
        <p
          className="min-w-0 font-hand text-xs text-muted-foreground [overflow-wrap:anywhere]"
          data-testid="ks-edit-preview"
        >
          {copy.kitchen.editPreview} {edited}
        </p>
      ) : null}

      {error ? (
        <div
          role="alert"
          className="flex min-w-0 flex-wrap items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {error instanceof Error && error.message.length > 0
              ? error.message
              : copy.errors.upstream}
          </span>
          <Button type="button" variant="outline" className="min-h-11" onClick={handleReset}>
            {copy.errors.retry}
          </Button>
        </div>
      ) : null}

      <div
        data-slot="ks-chat-frame"
        className="h-[620px] min-w-0 overflow-hidden rounded-xl border border-border bg-background"
      >
        <MessageList
          messages={messages}
          busy={busy}
          onRegenerate={handleRegenerate}
          onEditMessage={handleEdit}
          className="h-full"
        />
      </div>
    </div>
  )
}

function StashPickerSample() {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string[]>([])

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11 px-3"
          onClick={() => setOpen(true)}
        >
          StashPicker kholo
        </Button>
        {picked.length > 0 ? (
          <span className="min-w-0 font-mono text-xs text-muted-foreground wrap-break-word">
            picked: {picked.join(', ')}
          </span>
        ) : null}
      </div>
      <StashPicker
        open={open}
        onOpenChange={setOpen}
        threadId="ks-thread-1"
        docs={SAMPLE_STUDY_DOCS}
        onPicked={(docs) => setPicked(docs.map((doc) => doc.name))}
      />
    </div>
  )
}

function RichMarkdownSample() {
  return (
    <div className="flex min-w-0 max-w-(--chat-width) flex-col gap-2">
      <span className="font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.markdownSampleLabel}
      </span>
      <Message className="min-w-0" data-role="assistant">
        <MessageAvatar className="mt-4 self-start translate-y-0!">
          <Mascot mood="smug" />
        </MessageAvatar>
        <RuledSheet className="min-w-0 gap-2">
          <MessageHeader className="flex min-w-0 items-center gap-2">
            <span className="font-display text-sm leading-none text-foreground">NiNi</span>
            <span className="font-hand text-xs text-muted-foreground">10:42 PM</span>
          </MessageHeader>
          <Markdown text={KS_RICH_MARKDOWN} sources={SAMPLE_SOURCES} accent={0} />
        </RuledSheet>
      </Message>
    </div>
  )
}

function SourcesAndStashSamples() {
  const [selectedId, setSelectedId] = useState<string | null>(null)

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper px-4 py-3">
        <div className="min-w-0">
          <p className="mb-2 font-hand text-xs text-muted-foreground">
            {copy.kitchen.sourcesTrayLabel}
          </p>
          <SourcesLine sources={SAMPLE_LONG_SOURCES} messageId="ks-sources" />
        </div>
        <div className="w-full max-w-[320px] min-w-0">
          <p className="mb-2 font-hand text-xs text-muted-foreground">
            {copy.kitchen.sourcesCompactLabel}
          </p>
          <SourcesLine
            sources={SAMPLE_SOURCES}
            messageId="ks-sources-compact"
            defaultOpen={false}
          />
        </div>
        <div className="w-full max-w-[320px] min-w-0">
          <p className="mb-2 font-hand text-xs text-muted-foreground">
            {copy.kitchen.sourcesLongLabel}
          </p>
          <SourcesLine
            sources={SAMPLE_LONG_SOURCES}
            messageId="ks-sources-long"
            defaultOpen
          />
        </div>
      </div>

      <div className="min-w-0 rounded-xl border border-border bg-paper px-4 py-3">
        <p className="mb-2 font-hand text-xs text-muted-foreground">
          {copy.kitchen.sourcesCitationLabel}
        </p>
        <Markdown text={KS_CITATION_MARKDOWN} sources={SAMPLE_SOURCES} accent={0} />
      </div>

      <div className="flex min-w-0 flex-col gap-2.5">
        <p className="font-hand text-xs text-muted-foreground">
          DocCard, ready (linked), scanned (needsOcr), selectable + skeleton
        </p>
        <DocCard
          doc={SAMPLE_STUDY_DOCS[0] as StudyDoc}
          notebook={DEMO_NOTEBOOKS[0]}
          linkedToChat
          onOpen={() => toast(`KS preview: ${SAMPLE_STUDY_DOCS[0]?.name ?? ''}`)}
          onChat={() => toast(`KS chat: ${SAMPLE_STUDY_DOCS[0]?.name ?? ''}`)}
          onStartQuiz={() => toast(copy.library.quizSoon)}
          onDelete={() => toast(`KS delete: ${SAMPLE_STUDY_DOCS[0]?.name ?? ''}`)}
        />
        <DocCard
          doc={SAMPLE_STUDY_DOCS[1] as StudyDoc}
          onOpen={() => toast(`KS preview: ${SAMPLE_STUDY_DOCS[1]?.name ?? ''}`)}
          onChat={() => toast(`KS chat: ${SAMPLE_STUDY_DOCS[1]?.name ?? ''}`)}
          onStartQuiz={() => toast(copy.library.quizSoon)}
          onDelete={() => toast(`KS delete: ${SAMPLE_STUDY_DOCS[1]?.name ?? ''}`)}
        />
        <DocCard
          doc={SAMPLE_STUDY_DOCS[2] as StudyDoc}
          notebook={DEMO_NOTEBOOKS[0]}
          selectable
          selected={selectedId === SAMPLE_STUDY_DOCS[2]?.id}
          onToggleSelect={(doc) =>
            setSelectedId((current) => (current === doc.id ? null : doc.id))
          }
        />
        <DocCardSkeleton />
      </div>

      <StashPickerSample />

      <p className="font-hand text-xs text-muted-foreground">
        StashPicker: phone pe bottom Drawer, desktop pe Dialog; Stash ab Composer ke "+ → Stash se"
        se bhi khulta hai.
      </p>
    </div>
  )
}

function StashInboxSamples() {
  const [dragging, setDragging] = useState(false)
  const [uploads, setUploads] = useState<UploadItem[]>(() => [...KS_STASH_UPLOADS])

  const handleRetry = (id: string) => {
    setUploads((current) =>
      current.map((item) =>
        item.id === id
          ? { ...item, status: 'extracting', page: 1, total: 12, error: undefined }
          : item,
      ),
    )
    toast(`KS retry: ${id}`)
  }
  const handleRemove = (id: string) => {
    setUploads((current) => current.filter((item) => item.id !== id))
  }
  const emptyCast =
    BUILT_IN_PERSONAS.find((persona) => persona.id === 'sharma-ji-ka-beta') ??
    BUILT_IN_PERSONAS[0]

  return (
    <div data-slot="stash-inbox-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Paper inbox: live drag highlight + Upload button
          </span>
          <StashPaperInbox
            dragging={dragging}
            uploading={false}
            onPick={() => toast('KS upload picker')}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              toast('KS drop')
            }}
          />
        </div>
        <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Dragging state, 320 px (data-dragover, no layout shift)
          </span>
          <StashPaperInbox
            dragging
            uploading={false}
            onPick={() => toast('KS upload picker')}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={() => undefined}
            onDrop={(event) => event.preventDefault()}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Upload chits: queued, extracting (pages + unknown), saving, saved, failed
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="min-h-11"
            onClick={() => setUploads([...KS_STASH_UPLOADS])}
          >
            Upload chits reset kar
          </Button>
        </div>
        <StashUploadList
          items={uploads}
          uploading={false}
          onRetry={handleRetry}
          onRemove={handleRemove}
        />
        <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            320 px long name, failed chit with Retry / Hata de
          </span>
          <StashUploadList
            items={[KS_STASH_UPLOADS[5] as UploadItem]}
            uploading={false}
            onRetry={handleRetry}
            onRemove={() => undefined}
          />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Collapsible doc groups: folder icon/tint + count, loose group
          </span>
          <StashDocGroup
            title={DEMO_NOTEBOOKS[0]?.name ?? copy.library.foldersTitle}
            count={2}
            folder={DEMO_NOTEBOOKS[0] ?? null}
          >
            <ItemGroup className="min-w-0 gap-2.5">
              <DocCard
                doc={SAMPLE_STUDY_DOCS[0] as StudyDoc}
                onOpen={() => toast('KS preview')}
              />
              <DocCard
                doc={SAMPLE_STUDY_DOCS[2] as StudyDoc}
                onOpen={() => toast('KS preview')}
              />
            </ItemGroup>
          </StashDocGroup>
          <StashDocGroup title={copy.library.looseGroup} count={1}>
            <ItemGroup className="min-w-0 gap-2.5">
              <DocCard
                doc={SAMPLE_STUDY_DOCS[1] as StudyDoc}
                onOpen={() => toast('KS preview')}
              />
            </ItemGroup>
          </StashDocGroup>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Empty state: NiNi desk scene, existing copy, drag/chat hint, one CTA
          </span>
          <StashDeskEmpty
            title={copy.empty.library}
            description={copy.library.emptyDescription}
            hint={copy.library.emptyHint}
            cta={copy.library.upload}
            onUpload={() => toast('KS upload picker')}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.stashEmptyCharacterLabel}
          </span>
          <StashDeskEmpty
            title={copy.empty.library}
            description={copy.library.emptyDescription}
            hint={copy.library.emptyHint}
            cta={copy.library.upload}
            onUpload={() => toast('KS upload picker')}
            persona={emptyCast}
          />
        </div>
      </div>
    </div>
  )
}

function StashDocsSamples() {
  const [previewDoc, setPreviewDoc] = useState<StudyDoc | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<StudyDoc | null>(null)
  const notebookBio = DEMO_NOTEBOOKS[0] ?? null
  const notebookPhys = DEMO_NOTEBOOKS[1] ?? null
  const bioDoc = SAMPLE_STUDY_DOCS[0] as StudyDoc
  const scanDoc = SAMPLE_STUDY_DOCS[1] as StudyDoc
  const sampleAction = (action: string, doc: StudyDoc) =>
    toast(copy.kitchen.docSampleToast.replace('{action}', action).replace('{name}', doc.name))

  return (
    <div data-slot="stash-docs-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2.5">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.docCardsLabel}
          </span>
          <DocCard
            doc={bioDoc}
            notebook={notebookBio}
            linkedToChat
            onOpen={setPreviewDoc}
            onChat={(doc) => sampleAction(copy.library.chatWithDoc, doc)}
            onStartQuiz={(doc) => sampleAction(copy.library.quizDoc, doc)}
            onDelete={setDeleteTarget}
          />
          <DocCard
            doc={KS_DOC_DOCX}
            notebook={notebookPhys}
            onOpen={setPreviewDoc}
            onChat={(doc) => sampleAction(copy.library.chatWithDoc, doc)}
            onStartQuiz={(doc) => sampleAction(copy.library.quizDoc, doc)}
            onDelete={setDeleteTarget}
          />
          <DocCard doc={scanDoc} onOpen={setPreviewDoc} onDelete={setDeleteTarget} />
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
            <span className="font-hand text-xs font-bold text-muted-foreground">
              {copy.kitchen.docCardsLongLabel}
            </span>
            <DocCard
              doc={KS_DOC_LONG}
              notebook={notebookBio}
              onOpen={setPreviewDoc}
              onChat={(doc) => sampleAction(copy.library.chatWithDoc, doc)}
              onStartQuiz={(doc) => sampleAction(copy.library.quizDoc, doc)}
              onDelete={setDeleteTarget}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className="font-hand text-xs font-bold text-muted-foreground">
              {copy.kitchen.docCardsSkeletonLabel}
            </span>
            <DocCardSkeleton />
          </div>
          <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
            <span className="font-hand text-xs font-bold text-muted-foreground">
              {copy.kitchen.docUploadStatusLabel}
            </span>
            <DocUploadStatus progress={{ name: KS_DOC_LONG.name, page: 3, total: 12 }} />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper px-4 py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.docPreviewLabel}
          </span>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.docPreviewHint}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setPreviewDoc(KS_DOC_PREVIEW_LONG)}
          >
            {copy.kitchen.docPreviewLongOpen}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setPreviewDoc(bioDoc)}
          >
            {copy.kitchen.docPreviewOpen}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setPreviewDoc(scanDoc)}
          >
            {copy.kitchen.docPreviewScannedOpen}
          </Button>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word">
            {copy.kitchen.docDeleteLabel}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setDeleteTarget(bioDoc)}
          >
            {copy.kitchen.docDeleteOpen}
          </Button>
        </div>
      </div>

      <DocPreviewSheet
        doc={previewDoc}
        onOpenChange={(open) => {
          if (!open) setPreviewDoc(null)
        }}
        onChat={(doc) => {
          setPreviewDoc(null)
          sampleAction(copy.library.chatWithDoc, doc)
        }}
        onQuiz={(doc) => {
          setPreviewDoc(null)
          sampleAction(copy.library.quizDoc, doc)
        }}
        onDelete={(doc) => {
          setPreviewDoc(null)
          setDeleteTarget(doc)
        }}
      />
      <DeleteDocConfirm
        doc={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        onConfirm={() => {
          if (deleteTarget) sampleAction(copy.library.delete, deleteTarget)
          setDeleteTarget(null)
        }}
        deleting={false}
      />
    </div>
  )
}

function FolderWorkspaceSamples() {
  const folder = DEMO_NOTEBOOKS[0] as Notebook
  const parentFolder: Notebook = {
    ...folder,
    id: 'ks-folder-parent',
    name: 'Class 12 Biology',
    icon: 'book',
    colorIndex: 0,
  }
  const longFolder: Notebook = {
    ...folder,
    id: 'ks-folder-long',
    name: 'Class 12 Biology ke poore rough notes aur bahut lamba folder naam',
    colorIndex: 4,
  }
  const childFolders: readonly Notebook[] = [
    {
      ...folder,
      id: 'ks-child-photosynthesis',
      name: 'Photosynthesis',
      icon: 'leaf',
      emoji: '🌿',
      colorIndex: 2,
    },
    {
      ...folder,
      id: 'ks-child-cell',
      name: 'Cell division, mitosis aur meiosis ke saare traps poore chapter ke liye',
      icon: 'dna',
      colorIndex: 5,
    },
    {
      ...folder,
      id: 'ks-child-heart',
      name: 'Human physiology',
      icon: undefined,
      emoji: '🫀',
      colorIndex: 1,
    },
  ]
  const [tab, setTab] = useState<'chats' | 'files' | 'brief'>('chats')
  const [brief, setBrief] = useState(
    'JEE Physics. PYQ style sawaal, SI units, har jawab mein ek diagram idea.',
  )
  const [savedBrief, setSavedBrief] = useState(brief)
  const [selectedDocs, setSelectedDocs] = useState<ReadonlySet<string>>(() => new Set())
  const dirty = brief.trim() !== savedBrief.trim()

  const toggleDoc = (doc: StudyDoc) => {
    setSelectedDocs((current) => {
      const next = new Set(current)
      if (next.has(doc.id)) next.delete(doc.id)
      else next.add(doc.id)
      return next
    })
  }

  const saveBrief = () => {
    setSavedBrief(brief)
    toast('KS brief saved')
  }

  return (
    <div data-slot="folder-workspace-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Folder cover strip: folder tint, big icon, chat count, parent link, new chat CTA
          </span>
          <FolderCover
            folder={folder}
            chatCount={3}
            parent={parentFolder}
            newChatTo={`/chat?folder=${folder.id}`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Paper section tabs (live): count badges, highlighter indicator, arrow-key nav, 6 px
            content fade
          </span>
          <Tabs
            value={tab}
            onValueChange={(value) => {
              if (value === 'chats' || value === 'files' || value === 'brief') setTab(value)
            }}
            className="min-w-0 gap-3"
          >
            <FolderTabsBar chatCount={3} fileCount={2} />
            <TabsContent value="chats" className="min-w-0">
              <FolderTabPanel className="flex min-w-0 flex-col gap-3">
                <section className="flex min-w-0 flex-col gap-2">
                  <h3 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
                    {copy.folders.subfolders}
                  </h3>
                  <ul className="grid min-w-0 list-none gap-2.5 p-0 sm:grid-cols-2">
                    {childFolders.map((child) => (
                      <FolderSubfolderCard key={child.id} folder={child} chatCount={2} />
                    ))}
                  </ul>
                </section>
              </FolderTabPanel>
            </TabsContent>
            <TabsContent value="files" className="min-w-0">
              <FolderTabPanel>
                <p className="min-w-0 rounded-xl border-2 border-dashed border-foreground/25 bg-paper px-4 py-5 font-hand text-sm leading-relaxed font-bold text-muted-foreground wrap-break-word">
                  Files tab reuses StashPaperInbox, StashUploadList and DocCard, previewed above.
                </p>
              </FolderTabPanel>
            </TabsContent>
            <TabsContent value="brief" className="min-w-0">
              <FolderTabPanel>
                <FolderBriefEditor
                  value={brief}
                  onChange={setBrief}
                  dirty={dirty}
                  saving={false}
                  onSave={saveBrief}
                />
              </FolderTabPanel>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            320 px: long folder name, cover wraps without overflow
          </span>
          <FolderCover
            folder={longFolder}
            chatCount={12}
            parent={parentFolder}
            newChatTo={`/chat?folder=${longFolder.id}`}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Empty folder: sticky note with both existing actions
          </span>
          <FolderEmptyNote
            folder={folder}
            newChatTo={`/chat?folder=${folder.id}`}
            onAddFiles={() => toast('KS Files tab')}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Brief paper note: helper title, counter, save states (live)
          </span>
          <FolderBriefEditor
            value={brief}
            onChange={setBrief}
            dirty={dirty}
            saving={false}
            onSave={saveBrief}
          />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Shared FolderBrowser (320 px frame): breadcrumb, tinted folder cards, selectable doc
            cards
          </span>
          <div className="flex h-80 min-w-0 flex-col rounded-xl border-2 border-foreground/80 bg-paper p-2 shadow-ink">
            <FolderBrowser
              notebooks={DEMO_NOTEBOOKS}
              docs={SAMPLE_STUDY_DOCS}
              selectedDocIds={selectedDocs}
              onToggleDoc={toggleDoc}
              className="min-h-0 flex-1"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            Brief saving state: spinner label, disabled Save button
          </span>
          <FolderBriefEditor
            value={brief}
            onChange={setBrief}
            dirty
            saving
            onSave={() => undefined}
          />
        </div>
      </div>
    </div>
  )
}

function NotebookDialogSamples() {
  const [dialog, setDialog] = useState<{
    open: boolean
    notebook: Notebook | null
    parentId?: string | null
    parentName?: string | null
  }>({ open: false, notebook: null })
  const [deleteTarget, setDeleteTarget] = useState<Notebook | null>(null)
  const sampleFolder = DEMO_NOTEBOOKS[0]
  const notify = (action: string) =>
    toast(copy.kitchen.notebookSampleToast.replace('{action}', action))

  const reportMove = (
    threads: readonly Thread[],
    folderId: string | null,
    folders: readonly Notebook[],
  ) => {
    const folder = folders.find((item) => item.id === folderId)
    notify(
      folder
        ? `${threads.length} chats -> ${folder.name}`
        : copy.sidebar.removeFromFolder,
    )
  }

  return (
    <div data-slot="notebook-dialog-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-paper px-4 py-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.notebookDialogLabel}
        </span>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.notebookDialogHint}
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setDialog({ open: true, notebook: null })}
          >
            {copy.kitchen.notebookDialogCreateOpen}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setDialog({ open: true, notebook: sampleFolder })}
          >
            {copy.kitchen.notebookDialogEditOpen}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() =>
              setDialog({
                open: true,
                notebook: null,
                parentId: sampleFolder.id,
                parentName: sampleFolder.name,
              })
            }
          >
            {copy.kitchen.notebookDialogSubOpen}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => setDialog({ open: true, notebook: KS_LONG_NOTEBOOK })}
          >
            {copy.kitchen.notebookDialogLongOpen}
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/40 px-4 py-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.folderMenuLabel}
          </span>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.folderMenuHint}
          </p>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button type="button" variant="outline" className="min-h-11 gap-1.5 px-3" />
                }
              >
                <FolderInputIcon aria-hidden="true" />
                {copy.kitchen.folderMenuOpen}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <MoveToFolderMenu
                  threads={KS_FOLDER_MENU_THREADS}
                  notebooks={KS_FOLDER_MENU_NOTEBOOKS}
                  onMoved={(threads, folderId) =>
                    reportMove(threads, folderId, KS_FOLDER_MENU_NOTEBOOKS)
                  }
                  onCreateFolder={() => notify(copy.sidebar.newFolderAndMove)}
                />
              </DropdownMenuContent>
            </DropdownMenu>
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button type="button" variant="outline" className="min-h-11 gap-1.5 px-3" />
                }
              >
                <FolderInputIcon aria-hidden="true" />
                {copy.kitchen.folderMenuSubOpen}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-56">
                <MoveToFolderMenu
                  threads={KS_FOLDER_MENU_UNFILED}
                  notebooks={DEMO_NOTEBOOKS}
                  onMoved={(threads, folderId) =>
                    reportMove(threads, folderId, DEMO_NOTEBOOKS)
                  }
                  onCreateFolder={() => notify(copy.sidebar.newFolderAndMove)}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/40 px-4 py-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.folderRowMenuLabel}
          </span>
          <div className="flex w-64 max-w-full min-w-0 flex-col rounded-xl border border-border bg-sidebar p-1 text-sidebar-foreground">
            <SidebarProvider className="min-h-0 w-full">
              <SidebarMenu>
                <NotebookGroup
                  notebook={KS_LONG_NOTEBOOK}
                  threads={KS_FOLDER_MENU_THREADS}
                  notebooks={KS_FOLDER_MENU_NOTEBOOKS}
                  activeThreadId={null}
                  onNavigate={() => undefined}
                  onEdit={(notebook) => setDialog({ open: true, notebook })}
                  onDelete={(notebook) => setDeleteTarget(notebook)}
                  now={KS_THREAD_TIME}
                />
              </SidebarMenu>
            </SidebarProvider>
          </div>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.folderRowMenuHint}
          </p>
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="destructive"
          className="min-h-11 gap-1.5 px-3"
          onClick={() => setDeleteTarget(sampleFolder)}
        >
          <Trash2Icon aria-hidden="true" />
          {copy.kitchen.notebookDialogDeleteOpen}
        </Button>
        <span className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.notebookDialogDeleteLabel}
        </span>
      </div>

      <NotebookDialog
        open={dialog.open}
        notebook={dialog.notebook}
        parentId={dialog.parentId ?? null}
        parentName={dialog.parentName ?? null}
        onOpenChange={(open) => {
          if (!open) setDialog((current) => ({ ...current, open: false }))
        }}
        onCreated={(created) => notify(`${copy.notebooks.created}: ${created.name}`)}
      />
      <DeleteNotebookDialog
        open={deleteTarget !== null}
        notebook={deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
      />
    </div>
  )
}

function AllChatsSamples() {
  const notebooks = KS_PALETTE_NOTEBOOKS
  const notebooksById = useMemo(
    () => new Map(notebooks.map((notebook) => [notebook.id, notebook])),
    [notebooks],
  )
  const personaNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const persona of BUILT_IN_PERSONAS) names.set(persona.id, persona.name)
    return names
  }, [])
  const [now] = useState(() => Date.now())
  const longThread: Thread = useMemo(
    () => ({
      ...(KS_PALETTE_THREADS[1] as Thread),
      id: 'ks-chats-long',
      notebookId: 'ks-palette-long',
      title: 'Electrostatics, Gauss law aur conductors ke saare exam traps ek jagah',
      updatedAt: KS_PALETTE_TIME - 25 * 60_000,
    }),
    [],
  )
  const threads = useMemo(() => [...KS_PALETTE_THREADS, longThread], [longThread])
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<ChatsSortKey>('newest')
  const [filter, setFilter] = useState<ChatsFolderFilter>('all')
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState<ReadonlySet<string>>(
    () => new Set([KS_PALETTE_THREADS[0]?.id ?? '', KS_PALETTE_THREADS[1]?.id ?? '']),
  )
  const [renamingId, setRenamingId] = useState<string | null>(null)

  const counts = useMemo(() => {
    const byFolder = new Map<string, number>()
    let loose = 0
    for (const thread of threads) {
      const folderId = thread.notebookId ?? null
      if (folderId === null || !notebooksById.has(folderId)) loose += 1
      else byFolder.set(folderId, (byFolder.get(folderId) ?? 0) + 1)
    }
    return { byFolder, loose }
  }, [threads, notebooksById])

  const q = query.trim().toLowerCase()
  const visible = threads.filter((thread) => {
    if (q && !thread.title.toLowerCase().includes(q)) return false
    const folderId = thread.notebookId ?? null
    if (filter === 'none') return folderId === null || !notebooksById.has(folderId)
    if (filter !== 'all') return folderId === filter
    return true
  })
  const selectedThreads = threads.filter((thread) => selected.has(thread.id))
  const notify = (action: string) =>
    toast(copy.kitchen.chatsSampleToast.replace('{action}', action))

  const toggleSelected = (threadId: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(threadId)) next.delete(threadId)
      else next.add(threadId)
      return next
    })
  }

  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  return (
    <div data-slot="chats-library-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{copy.kitchen.chatsToolbarLabel}</span>
          <div className="h-[30rem] min-w-0 overflow-hidden rounded-2xl border border-border bg-background">
            <div
              data-slot="chats-scroll-frame"
              className="flex h-full min-w-0 flex-col gap-3 overflow-y-auto overscroll-contain p-3"
            >
              <ChatsToolbar
                query={query}
                onQueryChange={setQuery}
                sort={sort}
                onSortChange={setSort}
                selecting={selecting}
                onToggleSelecting={() => {
                  setRenamingId(null)
                  if (selecting) setSelected(new Set())
                  setSelecting(!selecting)
                }}
              />
              <ChatsFilterChips
                notebooks={notebooks}
                total={threads.length}
                looseCount={counts.loose}
                folderCounts={counts.byFolder}
                activeFilter={filter}
                onFilterChange={setFilter}
              />
              {visible.length > 0 ? (
                <ul className="flex min-w-0 shrink-0 list-none flex-col gap-2 p-0">
                  {visible.map((thread) => (
                    <ChatRow
                      key={thread.id}
                      thread={thread}
                      notebooks={notebooks}
                      notebook={
                        thread.notebookId ? (notebooksById.get(thread.notebookId) ?? null) : null
                      }
                      personaName={personaNames.get(thread.personaId)}
                      title={thread.title}
                      now={now}
                      selecting={selecting}
                      checked={selected.has(thread.id)}
                      renaming={renamingId === thread.id}
                      onToggleSelected={() => toggleSelected(thread.id)}
                      onRename={() => setRenamingId(thread.id)}
                      onRenameDone={() => setRenamingId(null)}
                    />
                  ))}
                </ul>
              ) : (
                <ChatsNoResultsEmpty
                  query={query}
                  onClearFilters={() => {
                    setQuery('')
                    setFilter('all')
                    notify('filters clear')
                  }}
                />
              )}
              {selecting ? (
                <ChatsBulkBar
                  count={selectedThreads.length}
                  selectedThreads={selectedThreads}
                  notebooks={notebooks}
                  onMove={(targets, folderId) => {
                    const folder = folderId ? notebooksById.get(folderId) : null
                    notify(
                      folder
                        ? `${targets.length} chats -> ${folder.name}`
                        : `${targets.length} chats unfiled`,
                    )
                    setSelected(new Set())
                  }}
                  onCreateFolder={() => notify('new folder dialog')}
                  onPin={() => notify(`${selectedThreads.length} chats pinned`)}
                  onDelete={() => notify(`${selectedThreads.length} chats deleted + undo`)}
                />
              ) : null}
            </div>
          </div>
          <p className="max-w-2xl min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.chatsPhoneHint}
          </p>
        </div>

        <div className="flex w-full max-w-[320px] min-w-0 flex-col gap-2">
          <span className={labelClass}>{copy.kitchen.chatsLongLabel}</span>
          <div className="flex min-w-0 flex-col gap-2 rounded-2xl border border-border bg-background p-2.5">
            <ul className="flex min-w-0 list-none flex-col gap-2 p-0">
              <ChatRow
                thread={longThread}
                notebooks={notebooks}
                notebook={notebooksById.get('ks-palette-long') ?? null}
                personaName={personaNames.get(longThread.personaId)}
                title={longThread.title}
                now={now}
                selecting
                checked
                onToggleSelected={() => undefined}
                onRename={() => undefined}
                onRenameDone={() => undefined}
              />
              <ChatRow
                thread={{
                  ...(KS_PALETTE_THREADS[0] as Thread),
                  pinned: true,
                  notebookId: 'ks-palette-bio',
                }}
                notebooks={notebooks}
                notebook={notebooksById.get('ks-palette-bio') ?? null}
                personaName={personaNames.get('sharma-ji-ka-beta') ?? 'Sharma Ji Ka Beta'}
                title={KS_PALETTE_THREADS[0]?.title ?? copy.chats.emptyTitle}
                now={now}
                selecting
                checked={false}
                onToggleSelected={() => undefined}
                onRename={() => undefined}
                onRenameDone={() => undefined}
              />
            </ul>
            <ChatsBulkBar
              count={2}
              selectedThreads={threads.slice(0, 2)}
              notebooks={notebooks}
              onMove={() => notify('move')}
              onCreateFolder={() => notify('new folder')}
              onPin={() => notify('pin')}
              onDelete={() => notify('delete + undo')}
              className="static"
            />
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{copy.kitchen.chatsEmptyNoChatsLabel}</span>
          <ChatsNoChatsEmpty />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{copy.kitchen.chatsEmptyNoResultsLabel}</span>
          <ChatsNoResultsEmpty query="entropy" onClearFilters={() => notify('filters clear')} />
        </div>
      </div>
    </div>
  )
}

function PickerSamples() {
  const [personaId, setPersonaId] = useState<string>('sharma-ji-ka-beta')
  const [tier, setTier] = useState<TierId>('medium')
  const [menuLog, setMenuLog] = useState('')

  const notePick = (item: string) => {
    setMenuLog(copy.kitchen.menuPickLog.replace('{item}', item))
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.pickerPersonaLabel}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <PersonaPicker
              value={personaId}
              onChange={setPersonaId}
              side="bottom"
              align="start"
            />
            <span className="min-w-0 font-mono text-xs text-muted-foreground">
              {copy.kitchen.pickerPersonaSelected.replace('{id}', personaId)}
            </span>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.pickerTierLabel}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <TierPicker value={tier} onChange={setTier} side="bottom" align="start" />
            <span className="min-w-0 font-mono text-xs text-muted-foreground">
              {copy.kitchen.pickerTierSelected.replace('{id}', tier)}
            </span>
          </div>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 sm:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.menuToolsLabel}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <ToolsMenu
              onOpenQuiz={() => notePick(copy.composer.tools.quiz)}
              onOpenGame={() => notePick(copy.composer.tools.game)}
              onOpenCheatSheet={() => notePick(copy.composer.tools.cheatSheet)}
              onOpenVisual={() => notePick(copy.composer.tools.visual)}
              onOpenFlashcard={() => notePick(copy.composer.tools.flashcard)}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.menuAttachLabel}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <AttachMenu onPick={(key) => notePick(copy.composer.attach[key])} />
            <span className="font-hand text-xs text-muted-foreground">
              {copy.composer.attach.label}
            </span>
          </div>
        </div>
      </div>
      {menuLog ? (
        <p
          data-slot="ks-menu-log"
          className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]"
        >
          {menuLog}
        </p>
      ) : null}
    </div>
  )
}

function ComposerSamples() {
  const [status, setStatus] = useState<ChatStatus>('streaming')
  const [log, setLog] = useState('')
  const [personaId, setPersonaId] = useState(DEFAULT_PERSONA_ID)
  const [tier, setTier] = useState<TierId>('medium')
  const [showFolderChip, setShowFolderChip] = useState(true)
  const { get: getPersona } = usePersonas()
  const personaName = getPersona(personaId).name

  const handleSend = (text: string, files: FileUIPart[]) => {
    setLog(
      files.length > 0
        ? copy.kitchen.composerSentFiles.replace('{count}', String(files.length))
        : copy.kitchen.composerSent.replace('{text}', text),
    )
    setStatus('streaming')
  }

  const handleStop = () => {
    setStatus('ready')
    setLog(copy.kitchen.composerStopped)
  }

  const slots = {
    personaName,
    personaSlot: <PersonaPicker value={personaId} onChange={setPersonaId} />,
    tierSlot: <TierPicker value={tier} onChange={setTier} />,
    mobilePickerSlot: (
      <MobileCharacterTierPicker
        personaId={personaId}
        tierId={tier}
        onPersonaChange={setPersonaId}
        onTierChange={setTier}
      />
    ),
  }

  const disabledSlots = {
    personaName,
    personaSlot: <PersonaPicker value={personaId} onChange={setPersonaId} disabled />,
    tierSlot: <TierPicker value={tier} onChange={setTier} disabled />,
    mobilePickerSlot: (
      <MobileCharacterTierPicker
        personaId={personaId}
        tierId={tier}
        onPersonaChange={setPersonaId}
        onTierChange={setTier}
        disabled
      />
    ),
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">Empty</span>
        <Composer
          onSend={handleSend}
          status="ready"
          onStop={handleStop}
          threadId="ks-composer-empty"
          {...slots}
        />
        <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
          {copy.kitchen.composerHintNote}
        </span>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Typing · counter after 80%
        </span>
        <Composer
          onSend={handleSend}
          status="ready"
          onStop={handleStop}
          threadId="ks-composer-long"
          initialText={KS_LONG_DRAFT}
          {...slots}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Streaming · send ↔ stop
        </span>
        <Composer
          onSend={handleSend}
          status={status}
          onStop={handleStop}
          threadId="ks-composer-stream"
          {...slots}
        />
        {log ? (
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
            {log}
          </p>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">Disabled</span>
        <Composer
          onSend={handleSend}
          status="ready"
          onStop={handleStop}
          disabledReason={copy.kitchen.composerDisabledReason}
          threadId="ks-composer-disabled"
          {...disabledSlots}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.composerSubmittingLabel}
        </span>
        <Composer
          onSend={handleSend}
          status="ready"
          submitting
          onStop={handleStop}
          threadId="ks-composer-pending"
          {...slots}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3 lg:col-span-2">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.composerNarrowLabel}
          </span>
          {!showFolderChip ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="min-h-11"
              onClick={() => setShowFolderChip(true)}
            >
              {copy.kitchen.composerFolderReset}
            </Button>
          ) : null}
        </div>
        <div className="w-[320px] max-w-full min-w-0">
          <Composer
            onSend={handleSend}
            status="ready"
            onStop={handleStop}
            threadId="ks-composer-narrow"
            folderChip={
              showFolderChip
                ? {
                    name: copy.kitchen.composerLongFolder,
                    colorIndex: 0,
                    onRemove: () => setShowFolderChip(false),
                  }
                : null
            }
            {...slots}
          />
        </div>
        <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
          {copy.kitchen.composerNarrowNote}
        </span>
      </div>
    </div>
  )
}

const SAMPLE_PHOTO =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="rgb(244,247,255)"/><text x="14" y="66" font-family="cursive" font-size="24" fill="rgb(39,67,214)">2x+3=11</text></svg>',
  )

const SAMPLE_ATTACHMENTS: readonly AttachmentDraft[] = [
  {
    id: 'ks-att-ready',
    kind: 'image',
    name: 'handwritten-math.jpg',
    status: 'ready',
    dataUrl: SAMPLE_PHOTO,
    mediaType: 'image/jpeg',
    bytes: 246_000,
    progress: 100,
  },
  {
    id: 'ks-att-processing',
    kind: 'image',
    name: 'physics-notes.png',
    status: 'processing',
    previewUrl: SAMPLE_PHOTO,
    progress: 42,
  },
  {
    id: 'ks-att-error',
    kind: 'image',
    name: 'IMG_2034.HEIC',
    status: 'error',
    error: copy.attachments.errors.heic,
  },
  {
    id: 'ks-att-long-image',
    kind: 'image',
    name: 'IMG_20261221_physics-chapter-4-work-energy-and-power-handwritten-notes-final-final-v2.jpg',
    status: 'ready',
    dataUrl: SAMPLE_PHOTO,
    mediaType: 'image/jpeg',
    bytes: 3_450_000,
    progress: 100,
  },
  {
    id: 'ks-doc-processing',
    kind: 'document',
    name: 'physics-notes.pdf',
    status: 'processing',
    bytes: 2_800_000,
    progress: { page: 3, total: 12 },
  },
  {
    id: 'ks-doc-ready',
    kind: 'document',
    name: 'biology-chapter-4.pdf',
    docKind: 'pdf',
    status: 'ready',
    bytes: 2_400_000,
    pages: 12,
    docId: 'ks-doc-ready-id',
  },
  {
    id: 'ks-doc-long',
    kind: 'document',
    name: 'physics-chapter-4-work-energy-and-power-important-numericals-2026-board-special.pdf',
    docKind: 'pdf',
    status: 'ready',
    bytes: 4_600_000,
    pages: 48,
    docId: 'ks-doc-long-id',
  },
  {
    id: 'ks-doc-docx',
    kind: 'document',
    name: 'history-revision-notes.docx',
    docKind: 'docx',
    status: 'ready',
    bytes: 860_000,
    pages: 18,
    docId: 'ks-doc-docx-id',
  },
  {
    id: 'ks-doc-text',
    kind: 'document',
    name: 'chapter-summary.txt',
    docKind: 'text',
    status: 'ready',
    bytes: 4_200,
    docId: 'ks-doc-text-id',
  },
  {
    id: 'ks-doc-truncated',
    kind: 'document',
    name: 'history-notes.docx',
    docKind: 'docx',
    status: 'ready',
    bytes: 1_200_000,
    truncated: true,
    docId: 'ks-doc-truncated-id',
  },
  {
    id: 'ks-doc-scanned',
    kind: 'document',
    name: 'scanned-test-paper.pdf',
    docKind: 'pdf',
    status: 'needsOcr',
    bytes: 5_000_000,
    pages: 6,
    docId: 'ks-doc-scanned-id',
  },
  {
    id: 'ks-doc-error',
    kind: 'document',
    name: 'semester-notes.pdf',
    status: 'error',
    bytes: 18_000_000,
    error: copy.errors.tooBig.replace('{mb}', '15'),
  },
]

function AttachmentSamples() {
  const [items, setItems] = useState<AttachmentDraft[]>(() => [...SAMPLE_ATTACHMENTS])

  const handleRemove = (id: string) => {
    const target = items.find((item) => item.id === id)
    setItems((current) => current.filter((item) => item.id !== id))
    if (target) toast(copy.kitchen.attachmentRemoved.replace('{name}', target.name))
  }

  const handleConvertScanned = (attachment: DocumentAttachmentDraft) => {
    toast(copy.kitchen.attachmentScanDemo)
    setItems((current) => current.filter((item) => item.id !== attachment.id))
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background p-3">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.attachmentsChipsLabel}
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => toast(copy.attachments.pasteToast)}
            >
              {copy.kitchen.attachmentPasteToast}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11"
              onClick={() => setItems([...SAMPLE_ATTACHMENTS])}
            >
              {copy.kitchen.attachmentReset}
            </Button>
          </div>
        </div>
        {items.length > 0 ? (
          <AttachmentChips
            attachments={items}
            onRemove={handleRemove}
            onConvertScanned={handleConvertScanned}
          />
        ) : (
          <p className="min-w-0 font-hand text-xs text-muted-foreground">
            {copy.kitchen.attachmentEmpty}
          </p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.attachmentsOverlayLabel}
        </span>
        <div className="relative h-56 min-w-0 overflow-hidden rounded-xl border border-border bg-paper">
          <DropOverlay open />
        </div>
      </div>
    </div>
  )
}

function dateKeyFromNow(days: number): string {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return localDateKey(date)
}

function EmptyStateSamples() {
  const soulWithExam: Soul = {
    ...DEMO_SOUL,
    examGoal: 'JEE Advanced 2027, IIT Bombay CSE',
    examDate: dateKeyFromNow(18),
  }
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-2">
        <ChatEmptyState />
      </div>
      <div className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-2">
        <ChatEmptyState soul={DEMO_SOUL} />
      </div>
      <div className="flex min-w-0 flex-col rounded-xl border border-border bg-background p-2">
        <ChatEmptyState soul={soulWithExam} />
      </div>
    </div>
  )
}

function ChaiBreakSample() {
  const [runId, setRunId] = useState(0)
  const [paused, setPaused] = useState(false)
  const [log, setLog] = useState('')
  const copyTone = useSettings((state) => state.copyTone)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'
  const cardClass =
    'flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3'
  const staticBody =
    copyTone === 'seedha'
      ? (copy.rituals.chaiBreak.body[0] ?? '')
      : pickLine(copy.rituals.chaiBreak.body, 'ks-chai-break')

  useEffect(
    () => () => {
      setChaiBreakQaThreshold(null)
    },
    [],
  )

  const startQa = () => {
    setChaiBreakQaThreshold(3000)
    setPaused(false)
    setLog('')
    setRunId((value) => value + 1)
  }

  const liveThreadId = `ks-chai-break-${runId}`

  return (
    <div data-slot="chai-break-samples" className="flex min-w-0 flex-col gap-3">
      <span className={labelClass}>{copy.kitchen.ritualsTitle}</span>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className={cardClass}>
          <span className={labelClass}>{copy.kitchen.chaiBreakSampleLabel}</span>
          <ChaiBreakNote
            body={staticBody}
            onDismiss={() => toast(copy.kitchen.chaiBreakDismissed)}
          />
        </div>
        <div className={`${cardClass} w-[320px] max-w-full`}>
          <span className={labelClass}>{copy.kitchen.chaiBreakNarrowLabel}</span>
          <ChaiBreakNote
            body={staticBody}
            onDismiss={() => toast(copy.kitchen.chaiBreakDismissed)}
          />
        </div>
      </div>
      <div className={cardClass}>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={labelClass}>{copy.kitchen.chaiBreakLiveLabel}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={startQa}
          >
            {copy.kitchen.chaiBreakStart}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="min-h-11"
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? copy.kitchen.chaiBreakResume : copy.kitchen.chaiBreakPause}
          </Button>
        </div>
        <FloatingNoteProvider>
          <div
            data-slot="ks-chai-break-demo"
            className="relative min-w-0 rounded-xl border border-border bg-background px-4 pt-64 pb-3 sm:px-6"
          >
            <div className="relative mx-auto w-full max-w-(--chat-width) min-w-0">
              <FloatingNoteArea>
                <ChaiBreak
                  key={liveThreadId}
                  threadId={liveThreadId}
                  paused={paused}
                  onDismiss={() => {
                    setLog(copy.kitchen.chaiBreakDismissed)
                    setPaused(false)
                  }}
                />
              </FloatingNoteArea>
              <div
                aria-hidden="true"
                data-slot="ks-chai-break-composer-mock"
                className="flex min-h-11 items-center rounded-lg border border-input bg-card px-3 font-hand text-sm text-muted-foreground"
              >
                {copy.kitchen.chaiBreakComposerMock}
              </div>
            </div>
          </div>
        </FloatingNoteProvider>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.kitchen.chaiBreakRunningNote}
        </p>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.kitchen.chaiBreakThresholdNote}
        </p>
        {log ? (
          <p
            data-slot="ks-chai-break-log"
            className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word"
          >
            {log}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function EasterEggsSample() {
  const activePersona = useActivePersona()
  const [sent, setSent] = useState('')
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  return (
    <div data-slot="easter-eggs-samples" className="flex min-w-0 flex-col gap-3">
      <span className={labelClass}>{copy.kitchen.easterEggsLabel}</span>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.easterEggsLogoLabel}</span>
          <Logo />
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.kitchen.easterEggsLogoNote}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.easterEggsPhraseLabel}</span>
          <div className="w-full max-w-md min-w-0">
            <Composer
              onSend={(text) => setSent(text)}
              personaName={activePersona.name}
              status="ready"
              onStop={() => undefined}
              threadId="ks-easter-egg-phrase"
              initialText="padhai nahi hogi"
            />
          </div>
          {sent ? (
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
              {copy.kitchen.composerSent.replace('{text}', sent)}
            </p>
          ) : null}
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.kitchen.easterEggsPhraseNote}
          </p>
        </div>
      </div>
    </div>
  )
}

function DeskSamples() {
  const futureExamDate = dateKeyFromNow(18)
  const futureMonth = dateKeyFromNow(40).slice(0, 7)
  const today = localDateKey()
  const pastExamDate = dateKeyFromNow(-3)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'
  const cardClass =
    'flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3'
  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.deskNoteSampleLabel}</span>
        <DeskNote className="max-w-sm" />
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.examCountdownSampleLabel}</span>
        <ExamCountdown
          examDate={futureExamDate}
          examGoal="JEE Advanced 2027, IIT Bombay CSE"
        />
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.examCountdownTodayLabel}</span>
        <ExamCountdown examDate={today} examGoal="NEET" />
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.examCountdownMonthLabel}</span>
        <ExamCountdown examDate={futureMonth} examGoal="Boards" />
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.examCountdownHiddenLabel}</span>
        <ExamCountdown examDate={pastExamDate} />
        <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.kitchen.examCountdownHiddenNote}
        </span>
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.examCountdownNoDateLabel}</span>
        <ExamCountdown />
        <span className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.kitchen.examCountdownHiddenNote}
        </span>
      </div>
    </div>
  )
}

const ONBOARDING_SAMPLE_DRAFT = createOnboardingDraft({
  name: 'Riya',
  addressAs: 'behen',
  stage: 'jee',
  scarySubjects: ['Physics'],
  strongSubjects: ['Maths'],
  interests: ['Cricket', 'Anime'],
  learnStyle: 'analogies',
  hinglish: 'balanced',
  roastLevel: 3,
  examGoal: 'JEE 2027',
  examDate: '2027-04',
  updatedAt: 0,
})

/** Field-by-field demo: each press fills one more Admit card row (swipe + tick). */
const ADMIT_INK_SEQUENCE: readonly {
  stepId: OnboardingStepId
  patch: Partial<OnboardingDraft>
}[] = [
  { stepId: 'name', patch: { name: 'Riya', addressAs: 'behen' } },
  { stepId: 'stage', patch: { stage: 'class-11-12-science' } },
  { stepId: 'scary', patch: { scarySubjects: ['Physics', 'Organic Chemistry'] } },
  { stepId: 'strong', patch: { strongSubjects: ['Maths'] } },
  { stepId: 'interests', patch: { interests: ['Cricket', 'Anime'] } },
  { stepId: 'style', patch: { learnStyle: 'analogies' } },
  { stepId: 'vibe', patch: { hinglish: 'balanced', roastLevel: 4 } },
  {
    stepId: 'goal',
    patch: { examGoal: 'JEE Advanced 2027, IIT Bombay CSE', examDate: '2027-04' },
  },
]

function AdmitInkSample() {
  const { reduced } = useMotionPrefs()
  const [count, setCount] = useState(0)
  const draft = useMemo(() => {
    let next = createOnboardingDraft()
    for (let index = 0; index < count; index += 1) {
      const entry = ADMIT_INK_SEQUENCE[index]
      if (entry) next = { ...next, ...entry.patch }
    }
    return next
  }, [count])
  const activeStepId = count > 0 ? ADMIT_INK_SEQUENCE[count - 1]?.stepId : undefined

  return (
    <div
      data-slot="admit-ink-sample"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.onboardingAdmitInkLabel}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-mono text-xs text-muted-foreground">
            {copy.kitchen.onboardingAdmitInkCount
              .replace('{done}', String(count))
              .replace('{total}', String(ADMIT_INK_SEQUENCE.length))}
          </span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            disabled={count >= ADMIT_INK_SEQUENCE.length}
            onClick={() => setCount((value) => Math.min(value + 1, ADMIT_INK_SEQUENCE.length))}
          >
            {copy.kitchen.onboardingAdmitInkNext}
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={count === 0}
            onClick={() => setCount(0)}
          >
            {copy.kitchen.onboardingAdmitInkReset}
          </Button>
        </div>
      </div>
      <AdmitCard
        draft={draft}
        activeStepId={activeStepId}
        reduced={reduced}
        className="w-full max-w-xs"
      />
    </div>
  )
}

function ResumeHintSample() {
  const { reduced } = useMotionPrefs()
  const [run, setRun] = useState(0)
  const [visible, setVisible] = useState(true)

  useEffect(() => {
    if (!visible) return
    const timeout = window.setTimeout(() => setVisible(false), 4000)
    return () => window.clearTimeout(timeout)
  }, [visible, run])

  return (
    <div
      data-slot="resume-hint-sample"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3"
    >
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.onboardingResumeHintLabel}
        </span>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => {
            setRun((value) => value + 1)
            setVisible(true)
          }}
        >
          {copy.kitchen.onboardingResumeHintReplay}
        </Button>
      </div>
      <div className="flex min-h-16 min-w-0 flex-col">
        <ResumeHint key={run} visible={visible} reduced={reduced} />
      </div>
    </div>
  )
}

function OnboardingToneSample() {
  const aside = copy.onboarding.asides.name
  const reaction = copy.onboarding.reactions.stage.jee
  const nudge = copy.onboarding.nudges.nameEmpty
  const rows = [
    {
      key: 'masti',
      label: copy.kitchen.onboardingToneMasti,
      aside: aside.masti,
      reaction: reaction[1] ?? reaction[0] ?? '',
      nudge: nudge.masti,
    },
    {
      key: 'seedha',
      label: copy.kitchen.onboardingToneSeedha,
      aside: aside.seedha,
      reaction: reaction[0] ?? '',
      nudge: nudge.seedha,
    },
  ] as const

  return (
    <div
      data-slot="onboarding-tone-sample"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3"
    >
      <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.onboardingToneLabel}
      </span>
      <div className="grid min-w-0 gap-2 sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.key}
            data-tone={row.key}
            className="flex min-w-0 flex-col gap-1.5 rounded-md border border-border bg-paper p-3"
          >
            <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
              {row.label}
            </span>
            <p className="min-w-0 text-sm leading-snug wrap-break-word">
              <span className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
                {copy.kitchen.onboardingToneAside}:{' '}
              </span>
              {row.aside}
            </p>
            <p className="min-w-0 font-hand text-sm leading-snug wrap-break-word">
              <span className="font-mono text-[10px] tracking-wide text-muted-foreground uppercase">
                {copy.kitchen.onboardingToneReaction}:{' '}
              </span>
              {row.reaction}
            </p>
            <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
              <span className="font-mono text-[10px] tracking-wide uppercase">
                {copy.kitchen.onboardingToneNudge}:{' '}
              </span>
              {row.nudge}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}

function OnboardingSamples() {
  const [flowKey, setFlowKey] = useState(0)
  const [showCard, setShowCard] = useState(true)
  const [showFinale, setShowFinale] = useState(false)
  const [finaleShareOpen, setFinaleShareOpen] = useState(false)
  const [showShortFinale, setShowShortFinale] = useState(false)
  const [shortShareOpen, setShortShareOpen] = useState(false)
  const { reduced } = useMotionPrefs()

  return (
    <div className="flex min-w-0 flex-col gap-5">
      <OnboardingToneSample />
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.onboardingCardLabel}
        </span>
        <div className="flex min-w-0 flex-col items-start gap-2">
          <AnimatePresence initial={false}>
            {showCard ? (
              <motion.div
                key="ks-onboarding-card"
                variants={presets.pop}
                initial={false}
                animate="visible"
                className="w-full min-w-0 max-w-md"
              >
                <OnboardingIntroCard
                  onStart={() => toast(copy.onboarding.introCard.cta)}
                  onDismiss={() => {
                    setShowCard(false)
                    toast(copy.onboarding.introCard.dismiss)
                  }}
                />
              </motion.div>
            ) : null}
          </AnimatePresence>
          {!showCard ? (
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setShowCard(true)}
            >
              {copy.kitchen.onboardingReset}
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.onboardingAdmitCardLabel}
        </span>
        <AdmitCard draft={ONBOARDING_SAMPLE_DRAFT} reduced={reduced} className="w-full max-w-xs" />
      </div>

      <AdmitInkSample />
      <ResumeHintSample />

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.onboardingFinaleLabel}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              if (showFinale) setFinaleShareOpen(false)
              setShowFinale((value) => !value)
            }}
          >
            {showFinale ? copy.kitchen.onboardingFinaleReset : copy.kitchen.onboardingFinaleButton}
          </Button>
        </div>
        {showFinale ? (
          <div className="flex h-[70dvh] max-h-[720px] min-h-[520px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
            <OnboardingFinale
              draft={ONBOARDING_SAMPLE_DRAFT}
              reduced={reduced}
              short={false}
              onContinue={() => setShowFinale(false)}
              shareOpen={finaleShareOpen}
              onShareOpenChange={setFinaleShareOpen}
            />
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.onboardingFinaleShortLabel}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() => {
              if (showShortFinale) setShortShareOpen(false)
              setShowShortFinale((value) => !value)
            }}
          >
            {showShortFinale
              ? copy.kitchen.onboardingFinaleShortReset
              : copy.kitchen.onboardingFinaleShortButton}
          </Button>
        </div>
        {showShortFinale ? (
          <div className="mx-auto flex h-[70dvh] max-h-[720px] min-h-[520px] w-full max-w-[320px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
            <OnboardingFinale
              draft={ONBOARDING_SAMPLE_DRAFT}
              reduced={reduced}
              short
              onContinue={() => setShowShortFinale(false)}
              shareOpen={shortShareOpen}
              onShareOpenChange={setShortShareOpen}
            />
          </div>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.onboardingFlowLabel}
          </span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            onClick={() => setFlowKey((key) => key + 1)}
          >
            {copy.kitchen.onboardingReset}
          </Button>
        </div>
        <div className="flex h-[70dvh] max-h-[720px] min-h-[520px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
          <OnboardingFlow
            key={flowKey}
            variant="embedded"
            onDone={() => undefined}
            onFinished={() => {
              toast(copy.kitchen.onboardingSampleDone)
              setFlowKey((key) => key + 1)
            }}
            onSkip={() => {
              toast(copy.kitchen.onboardingSampleSkip)
              setFlowKey((key) => key + 1)
            }}
          />
        </div>
      </div>
    </div>
  )
}

function ErrorSampleFrame({
  label,
  children,
}: {
  label: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
      <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word [overflow-wrap:anywhere]">
        {label}
      </span>
      {children}
    </div>
  )
}

function ErrorTurnSamples() {
  const [retries, setRetries] = useState(0)
  const bump = () => setRetries((count) => count + 1)

  return (
    <div data-slot="error-turn-samples" className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <ErrorSampleFrame label={copy.kitchen.errorOfflineLabel}>
          <ErrorTurn offline onRetry={bump} />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorRateLimitLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'RATE_LIMITED', message: copy.errors.rateLimit },
              }),
              statusCode: 429,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorTimeoutLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'UPSTREAM_TIMEOUT', message: copy.errors.timeout },
              }),
              statusCode: 504,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorUpstreamLabel}>
          <ErrorTurn error={new Error(copy.errors.upstream)} onRetry={bump} />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorAuthLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'UNAUTHORIZED', message: copy.errors.unauthorized },
              }),
              statusCode: 401,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorTooLargeLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'PAYLOAD_TOO_LARGE', message: copy.errors.requestTooLarge },
              }),
              statusCode: 413,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorBadRequestLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'BAD_REQUEST', message: copy.errors.badRequest },
              }),
              statusCode: 400,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorInternalLabel}>
          <ErrorTurn
            error={{
              message: JSON.stringify({
                error: { code: 'INTERNAL', message: copy.errors.internal },
              }),
              statusCode: 500,
            }}
            onRetry={bump}
          />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorGenericLabel}>
          <ErrorTurn onRetry={bump} />
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorNoticeLabel}>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <NoticeBadge kind="tier-fallback" />
            <NoticeBadge kind="context-trimmed" />
          </div>
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorInterruptedLabel}>
          <Message
            align="start"
            className="min-w-0 max-sm:flex-col"
            data-role="assistant"
            data-interrupted="true"
          >
            <MessageAvatar className="mt-4 self-start translate-y-0!">
              <Mascot mood="sad" />
            </MessageAvatar>
            <RuledSheet className="min-w-0 gap-2">
              <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-display text-sm leading-none text-foreground">NiNi</span>
              </MessageHeader>
              <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
                {copy.kitchen.errorInterruptedPartial}
              </p>
              <ErrorTurn inline message={copy.chat.interrupted} onRetry={bump} />
            </RuledSheet>
          </Message>
        </ErrorSampleFrame>
        <ErrorSampleFrame label={copy.kitchen.errorInterruptedErrorLabel}>
          <Message
            align="start"
            className="min-w-0 max-sm:flex-col"
            data-role="assistant"
            data-interrupted="true"
          >
            <MessageAvatar className="mt-4 self-start translate-y-0!">
              <Mascot mood="thinking" />
            </MessageAvatar>
            <RuledSheet className="min-w-0 gap-2">
              <MessageHeader className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-display text-sm leading-none text-foreground">NiNi</span>
              </MessageHeader>
              <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word [overflow-wrap:anywhere]">
                {copy.kitchen.errorInterruptedPartial}
              </p>
              <ErrorTurn inline error={new Error(copy.errors.timeout)} onRetry={bump} />
            </RuledSheet>
          </Message>
        </ErrorSampleFrame>
      </div>
      <div className="w-[320px] max-w-full">
        <ErrorSampleFrame label={copy.kitchen.errorLongLabel}>
          <ErrorTurn message={copy.kitchen.errorLongMessage} onRetry={bump} />
        </ErrorSampleFrame>
      </div>
      {retries > 0 ? (
        <p className="font-mono text-xs text-muted-foreground">
          {copy.kitchen.retryClicks.replace('{count}', String(retries))}
        </p>
      ) : null}
    </div>
  )
}

const KS_REWIND_MESSAGE: NiniUIMessage = {
  id: 'ks-rewind-sample',
  role: 'assistant',
  parts: [{ type: 'text', text: copy.kitchen.rewindSampleReply }],
  metadata: { createdAt: KS_TIME, personaId: 'nini' },
}

const KS_MEMORY_SAVED: MemoryItem = {
  id: 'ks-chip-saved-1',
  text: 'Exam se pehle short answers chahiye',
  kind: 'preference',
  source: 'chat',
  pinned: false,
  createdAt: KS_TIME,
  updatedAt: KS_TIME,
}

const KS_MEMORY_SAVED_2: MemoryItem = {
  id: 'ks-chip-saved-2',
  text: 'Cricket analogies pasand hain',
  kind: 'interest',
  source: 'chat',
  pinned: false,
  createdAt: KS_TIME,
  updatedAt: KS_TIME,
}

const KS_MEMORY_UPDATED: MemoryItem = {
  id: 'ks-chip-updated',
  text: 'NEET 2027 ka target',
  kind: 'goal',
  source: 'chat',
  pinned: false,
  createdAt: KS_TIME,
  updatedAt: KS_TIME,
}

const KS_MEMORY_REMOVED: MemoryItem = {
  id: 'ks-chip-removed',
  text: 'Group study pasand nahi',
  kind: 'preference',
  source: 'chat',
  pinned: false,
  createdAt: KS_TIME,
  updatedAt: KS_TIME,
}

const KS_MEMORY_CHIP_RESULT: AppliedMemoryOps = {
  threadId: 'ks-thread',
  added: [KS_MEMORY_SAVED, KS_MEMORY_SAVED_2],
  updated: [KS_MEMORY_UPDATED],
  removed: [KS_MEMORY_REMOVED],
}

const KS_MEMORY_CHIP_UNDONE_RESULT: AppliedMemoryOps = {
  threadId: 'ks-thread',
  added: [KS_MEMORY_SAVED, KS_MEMORY_SAVED_2],
  updated: [],
  removed: [],
}

const KS_MEMORY_SAVED_LONG: MemoryItem = {
  id: 'ks-chip-saved-long',
  text: copy.kitchen.memoryLongNote,
  kind: 'preference',
  source: 'chat',
  pinned: false,
  createdAt: KS_TIME,
  updatedAt: KS_TIME,
}

const KS_MEMORY_CHIP_OVERFLOW_RESULT: AppliedMemoryOps = {
  threadId: 'ks-thread',
  added: [KS_MEMORY_SAVED, KS_MEMORY_SAVED_2, KS_MEMORY_UPDATED, KS_MEMORY_REMOVED],
  updated: [],
  removed: [],
}

const KS_MEMORY_CHIP_LONG_RESULT: AppliedMemoryOps = {
  threadId: 'ks-thread',
  added: [KS_MEMORY_SAVED_LONG],
  updated: [KS_MEMORY_UPDATED],
  removed: [],
}

const KS_TRACE_MEMORIES: readonly Pick<MemoryItem, 'id' | 'text' | 'kind'>[] = [
  {
    id: 'ks-mem-1',
    text: 'Exam se pehle short answers chahiye',
    kind: 'preference',
  },
  {
    id: 'ks-mem-2',
    text: 'Mitosis vs meiosis mein confusion',
    kind: 'struggle',
  },
]

const sortPreviewMemories = (items: readonly MemoryItem[]): MemoryItem[] =>
  [...items].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      (b.lastUsedAt ?? b.updatedAt) - (a.lastUsedAt ?? a.updatedAt),
  )

const KS_MEMORY_BOARD_NOTES: readonly MemoryItem[] = sortPreviewMemories([
  { ...KS_MEMORY_SAVED, id: 'ks-board-1', pinned: true, source: 'chat' },
  { ...KS_MEMORY_UPDATED, id: 'ks-board-2', pinned: true, source: 'onboarding' },
  {
    id: 'ks-board-3',
    text: 'Mitosis vs meiosis mein confusion',
    kind: 'struggle',
    source: 'quiz',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
  { ...KS_MEMORY_SAVED_2, id: 'ks-board-4', pinned: false, source: 'user' },
  {
    id: 'ks-board-5',
    text: copy.kitchen.memoryLongNote,
    kind: 'fact',
    source: 'user',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
])

const KS_MEMORY_BOARD_LONG_NOTES: readonly MemoryItem[] = sortPreviewMemories([
  {
    id: 'ks-board-long-1',
    text: copy.kitchen.memoryBoardLongNote,
    kind: 'struggle',
    source: 'chat',
    pinned: true,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
  {
    id: 'ks-board-long-2',
    text: copy.kitchen.memoryBoardLongPinned,
    kind: 'preference',
    source: 'user',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
])

const KS_MEMORY_TRACE_MESSAGE: NiniUIMessage = {
  id: 'ks-memory-trace',
  role: 'assistant',
  parts: [{ type: 'text', text: copy.kitchen.memoryLineMessage }],
  metadata: {
    createdAt: KS_TIME,
    personaId: 'nini',
    memoryIds: ['ks-mem-1', 'ks-mem-2'],
  },
}

const KS_WAIT_REASONING =
  'Pehle main photosynthesis ke dono phases ka flow yaad karti hoon: light reaction thylakoid mein, Calvin cycle stroma mein. Phir tere notes se matching chunks nikalungi aur ek chhoti table mein compare karungi. Aakhir mein ek mnemonic banaungi taaki exam mein dono phases yaad rahein.'

const KS_WAIT_SOURCES: readonly SourceDocumentPart[] = [
  {
    type: 'source-document',
    sourceId: 'KS-S1',
    mediaType: 'text/plain',
    title: 'bio-notes.pdf · p.4',
    filename: 'bio-notes.pdf',
    providerMetadata: {
      nini: {
        locator: 'p.4',
        snippet: 'Light reaction thylakoid membrane mein hota hai aur ATP aur NADPH banata hai.',
      },
    },
  },
  {
    type: 'source-document',
    sourceId: 'KS-S2',
    mediaType: 'text/plain',
    title: 'bio-notes.pdf · p.7',
    filename: 'bio-notes.pdf',
    providerMetadata: {
      nini: {
        locator: 'p.7',
        snippet: 'Calvin cycle stroma mein chalta hai aur glucose banata hai.',
      },
    },
  },
]

const KS_WAIT_USER_MESSAGES: NiniUIMessage[] = [
  {
    id: 'ks-wait-user',
    role: 'user',
    parts: [
      {
        type: 'text',
        text: 'Photosynthesis ke light reaction aur Calvin cycle ko simple words mein samjha de.',
      },
    ],
    metadata: { createdAt: KS_TIME },
  },
]

const KS_WAIT_RUNNING_MESSAGE: NiniUIMessage = {
  id: 'ks-wait-running',
  role: 'assistant',
  parts: [
    { type: 'reasoning', text: KS_LONG_REASONING, state: 'streaming' },
    ...KS_WAIT_SOURCES,
  ],
  metadata: { createdAt: KS_TIME, personaId: 'nini' },
}

const KS_WAIT_CHECKLIST_MESSAGE: NiniUIMessage = {
  id: 'ks-wait-checklist',
  role: 'assistant',
  parts: [
    { type: 'reasoning', text: KS_LONG_REASONING, state: 'done' },
    ...KS_WAIT_SOURCES,
    {
      type: 'text',
      text: 'Photosynthesis ke do phases hote hain: light reaction aur Calvin cycle, dono ko ek kahani ki tarah yaad rakh.',
      state: 'done',
    },
  ],
  metadata: {
    createdAt: KS_TIME,
    personaId: 'nini',
    reasoningMs: 4200,
    memoryIds: ['ks-mem-1', 'ks-mem-2'],
  },
}

function WaitingTheatreSamples() {
  return (
    <div
      data-slot="waiting-theatre-samples"
      className="flex min-w-0 flex-col gap-4"
    >
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.waitingRowLabel}
        </span>
        <div className="flex h-80 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
          <MessageList
            messages={KS_WAIT_USER_MESSAGES}
            busy
            pendingPersonaId={DEFAULT_PERSONA_ID}
          />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.waitingReasoningRunningLabel}
          </span>
          <Trace className="min-w-0">
            <ReasoningLine text={KS_WAIT_REASONING} running />
          </Trace>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.waitingReasoningDoneLabel}
          </span>
          <Trace className="min-w-0">
            <ReasoningLine text={KS_WAIT_REASONING} running={false} seconds={4} />
          </Trace>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.waitingChecklistRunningLabel}
          </span>
          <WorkTrace
            message={KS_WAIT_RUNNING_MESSAGE}
            streaming
            personaId="nini"
            memories={KS_TRACE_MEMORIES}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.waitingChecklistDoneLabel}
          </span>
          <WorkTrace
            message={KS_WAIT_CHECKLIST_MESSAGE}
            personaId="nini"
            memories={KS_TRACE_MEMORIES}
          />
        </div>
      </div>
      <CastVoiceSamples />
    </div>
  )
}

function CastVoiceSamples() {
  const copyTone = useSettings((state) => state.copyTone)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'
  const metaClass = 'min-w-0 font-hand text-xs leading-snug text-muted-foreground'
  const lineClass =
    'min-w-0 text-sm leading-snug text-foreground wrap-break-word [overflow-wrap:anywhere]'
  const rows = [
    ...BUILT_IN_PERSONAS.map((persona) => ({ id: persona.id, name: persona.name })),
    { id: 'ks-custom-cast-voice', name: copy.kitchen.castVoiceFallbackLabel },
  ]
  const longestLabel = BUILT_IN_PERSONAS.flatMap((persona) => [
    ...thinkingLabelsFor(persona.id),
  ]).reduce((longest, line) => (line.length > longest.length ? line : longest), '')
  const longestAside = BUILT_IN_PERSONAS.flatMap((persona) => [
    ...thinkingAsideFor(persona.id),
  ]).reduce((longest, line) => (line.length > longest.length ? line : longest), '')

  return (
    <div
      data-slot="cast-voice-samples"
      data-copy-tone={copyTone}
      className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background p-3"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className={labelClass}>{copy.kitchen.castVoiceLabel}</span>
        <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.kitchen.castVoiceNote}
        </p>
      </div>
      <ul data-slot="cast-voice-grid" className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {rows.map((row) => {
          const thinking = pickLine(
            thinkingLabelsFor(row.id),
            `${row.id}:ks-voice-thinking`,
          )
          const aside = pickLine(thinkingAsideFor(row.id), `${row.id}:reassurance`)
          const done = pickLine(thinkingDoneFor(row.id), `${row.id}:ks-voice-done`, {
            s: '4',
          })
          return (
            <li
              key={row.id}
              data-slot="cast-voice-card"
              data-persona-id={row.id}
              className="flex min-w-0 flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2"
            >
              <span className="min-w-0 font-display text-sm font-semibold text-foreground wrap-break-word">
                {row.name}
              </span>
              <span className={metaClass}>{copy.kitchen.castVoiceThinking}</span>
              <span className={lineClass} title={thinking}>
                {thinking}
              </span>
              <span className={metaClass}>{copy.kitchen.castVoiceAside}</span>
              <span className={lineClass} title={aside}>
                {aside}
              </span>
              <span className={metaClass}>{copy.kitchen.castVoiceDone}</span>
              <span className={lineClass}>{done}</span>
            </li>
          )
        })}
      </ul>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className={labelClass}>{copy.kitchen.castVoiceNarrowLabel}</span>
        <div
          data-slot="cast-voice-narrow"
          className="flex w-[320px] max-w-full min-w-0 flex-col gap-2 rounded-lg border border-border bg-background p-3"
        >
          <RuledSheet className="min-w-0 py-3">
            <div className="flex min-w-0 flex-col gap-1 font-hand text-base text-muted-foreground">
              <span
                data-slot="cast-voice-longest-label"
                className="min-w-0 truncate"
                title={longestLabel}
              >
                {longestLabel}
              </span>
              <span
                data-slot="cast-voice-longest-aside"
                className="min-w-0 font-hand text-sm leading-snug text-muted-foreground/90 wrap-break-word [overflow-wrap:anywhere]"
              >
                {longestAside}
              </span>
            </div>
          </RuledSheet>
        </div>
      </div>
    </div>
  )
}

const KS_SCROLL_PROMPTS = [
  'Newton ka third law ek line mein?',
  'Photosynthesis ke do phases kaun se hain?',
  'Quadratic ka discriminant kya batata hai?',
  'Mitosis aur meiosis mein main farq?',
  'Mole concept ka ek simple formula?',
  'Integration by parts kab use karte hain?',
] as const

const KS_SCROLL_ANSWERS = [
  'Har action ka barabar aur ulta reaction hota hai, alag objects pe. Bas itna yaad rakh.',
  'Light reaction thylakoid mein, Calvin cycle stroma mein. Pehle floodlight, phir kitchen.',
  'D = b² - 4ac. Positive pe do real roots, zero pe ek, negative pe complex.',
  'Mitosis body cells ke liye, meiosis gametes ke liye. Meiosis mein do divisions hote hain.',
  'Moles = mass / molar mass. Aur ek mole mein 6.022 × 10²³ particles.',
  'Jab do functions ka product ho aur ek ka derivative aasan ho, tab ILATE rule lagao.',
] as const

const KS_SCROLL_LONG_ANSWER = [
  'Entropy aur free expansion ko ek chhoti kahani se samajh:',
  '',
  '1. **Free expansion**: insulated container mein gas ek chamber se doosre khaali chamber mein khud phailti hai. Koi piston nahi, koi kaam nahi (W = 0).',
  '2. Container insulated hai, isliye heat bhi nahi jaati (Q = 0), aur internal energy + temperature wahi rehte hain.',
  '3. **Entropy** badhti hai kyunki gas ke paas ab zyada microstates hain: wahi molecules poore container mein ghoom sakte hain.',
  '',
  'Formula side: reversible process mein ΔS = q/T, par free expansion irreversible hai, isliye direct q/T mat lagao. Ideal gas ke liye ΔS = nR ln(V₂/V₁).',
  '',
  'Trap: log sochte hain gas thandi ho jaayegi, par insulated free expansion mein T constant rehta hai. Exam mein work done aur heat exchange dono zero likhna.',
  '',
  'Yaad rakhne ka tareeka: gas khud phaili = koi mehnat nahi = temperature same, par chaos zyada. Bas yahi entropy hai.',
].join('\n')

/** 60 messages (30 turns): long enough to scroll both ways and test fades. */
function buildScrollThread(): NiniUIMessage[] {
  const messages: NiniUIMessage[] = []
  for (let index = 0; index < 30; index += 1) {
    const isLast = index === 29
    const prompt = KS_SCROLL_PROMPTS[index % KS_SCROLL_PROMPTS.length]
    const answer = isLast
      ? KS_SCROLL_LONG_ANSWER
      : KS_SCROLL_ANSWERS[index % KS_SCROLL_ANSWERS.length]
    const createdAt = KS_TIME + index * 60_000
    messages.push(
      {
        id: `ks-scroll-user-${index}`,
        role: 'user',
        parts: [{ type: 'text', text: isLast ? 'Entropy aur free expansion ka full scene samjha de.' : prompt }],
        metadata: { createdAt },
      },
      {
        id: `ks-scroll-assistant-${index}`,
        role: 'assistant',
        parts: [{ type: 'text', text: answer, state: 'done' }],
        metadata: { createdAt: createdAt + 2400, personaId: 'nini' },
      },
    )
  }
  return messages
}

function ChatScrollSamples() {
  const [initial] = useState(buildScrollThread)
  const [messages, setMessages] = useState<NiniUIMessage[]>(initial)
  const [runKey, setRunKey] = useState(0)
  const turnRef = useRef(0)

  const addTurn = () => {
    turnRef.current += 1
    const turn = turnRef.current
    const createdAt = KS_TIME + 3_600_000 + turn * 10_000
    setMessages((current) => [
      ...current,
      {
        id: `ks-scroll-new-user-${turn}`,
        role: 'user',
        parts: [{ type: 'text', text: copy.kitchen.scrollNewUser }],
        metadata: { createdAt },
      },
      {
        id: `ks-scroll-new-assistant-${turn}`,
        role: 'assistant',
        parts: [{ type: 'text', text: copy.kitchen.scrollNewAnswer, state: 'done' }],
        metadata: { createdAt: createdAt + 1200, personaId: 'nini' },
      },
    ])
  }

  const reset = () => {
    turnRef.current = 0
    setMessages(initial)
    setRunKey((key) => key + 1)
  }

  return (
    <div data-slot="chat-scroll-samples" className="flex min-w-0 flex-col gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button type="button" variant="outline" className="min-h-11" onClick={addTurn}>
          {copy.kitchen.scrollNewTurn}
        </Button>
        <Button type="button" variant="ghost" className="min-h-11" onClick={reset}>
          {copy.kitchen.scrollReset}
        </Button>
      </div>
      <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.scrollThreadLabel}
      </span>
      <div className="h-[420px] min-w-0 overflow-hidden rounded-xl border border-border bg-background">
        <MessageList key={runKey} messages={messages} className="h-full" />
      </div>
      <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
        {copy.kitchen.scrollFadeNote}
      </p>
    </div>
  )
}

function MemorySamples() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.memoryChipLabel}
        </span>
        <MemoryChip result={KS_MEMORY_CHIP_RESULT} preview animateIn />
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="font-hand text-xs text-muted-foreground">
            {copy.kitchen.memoryChipUndoneLabel}
          </span>
          <MemoryChip
            result={KS_MEMORY_CHIP_UNDONE_RESULT}
            preview
            previewUndone={[KS_MEMORY_SAVED.id]}
          />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.memoryChipOverflowLabel}
          </span>
          <MemoryChip result={KS_MEMORY_CHIP_OVERFLOW_RESULT} preview animateIn />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.memoryChipStaticLabel}
          </span>
          <MemoryChip result={KS_MEMORY_CHIP_RESULT} preview />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.memoryChipLongLabel}
        </span>
        <div className="w-full max-w-80 min-w-0">
          <MemoryChip result={KS_MEMORY_CHIP_LONG_RESULT} preview animateIn />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.memoryLineLabel}
        </span>
        <WorkTrace message={KS_MEMORY_TRACE_MESSAGE} memories={KS_TRACE_MEMORIES} />
      </div>
      <LearnSamples />
    </div>
  )
}

const KS_MEME = {
  template: 'panik-kalm-panik',
  lines: ['Sawaal: 4 step ka numerical', 'Formula yaad aaya: 2 step', 'Units convert nahi kiye!'],
  url: 'https://api.memegen.link/images/panik-kalm-panik/Sawaal:_4_step_ka_numerical/Formula_yaad_aaya:_2_step/Units_convert_nahi_kiye!.jpg',
}

const KS_MEME_FALLBACK = {
  template: 'drake',
  lines: ['Ratta: formula yaad, matlab bhool', 'Samajh: ek derivation, sab clear'],
  url: 'https://api.memegen.link/images/drake/ratta:_formula_yaad,_matlab_bhool/samajh:_ek_derivation,_sab_clear.jpg',
}

function MemeSamples() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.memeDemoLabel}
        </span>
        <MemeCard meme={KS_MEME} animateIn />
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.memeHistoricalLabel}
          </span>
          <MemeCard meme={KS_MEME} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.memeFallbackLabel}
          </span>
          <MemeCard meme={KS_MEME_FALLBACK} previewImageError />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.memeNarrowLabel}
        </span>
        <div className="w-[320px] max-w-full min-w-0 rounded-lg border border-border bg-paper p-3">
          <MemeCard meme={KS_MEME} />
        </div>
      </div>
    </div>
  )
}

function FollowupSamples() {
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.suggestionsDemoLabel}
        </span>
        <div className="w-full max-w-md min-w-0">
          <SuggestionChips
            suggestions={copy.kitchen.suggestions}
            onSelect={(text) =>
              toast(copy.kitchen.suggestionPicked.replace('{text}', text))
            }
            onQuiz={() => toast(copy.kitchen.suggestionQuizPicked)}
            animateIn
            headerKey="ks-suggestions"
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.suggestionsWrapLabel}
        </span>
        <div className="w-full max-w-[320px] min-w-0 rounded-lg border border-border bg-paper px-4 py-2.5">
          <SuggestionChips
            suggestions={copy.kitchen.suggestionsLong}
            onSelect={(text) =>
              toast(copy.kitchen.suggestionPicked.replace('{text}', text))
            }
            onQuiz={() => toast(copy.kitchen.suggestionQuizPicked)}
            headerKey="ks-suggestions-wrap"
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.suggestionsHighlightLabel}
        </span>
        <div className="w-full max-w-md min-w-0">
          <SuggestionChips
            suggestions={copy.kitchen.suggestions.slice(0, 2)}
            onSelect={(text) =>
              toast(copy.kitchen.suggestionPicked.replace('{text}', text))
            }
            onQuiz={() => toast(copy.kitchen.suggestionQuizPicked)}
            quizHighlight
            headerKey="ks-suggestions-highlight"
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.contextDemoLabel}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <ContextMeter tier="medium" usedTokens={5_000} />
            <span className="font-mono text-xs text-muted-foreground">low · 13%</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ContextMeter tier="medium" usedTokens={24_000} />
            <span className="font-mono text-xs text-muted-foreground">mid · 64%</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <ContextMeter tier="medium" usedTokens={36_000} />
            <span className="font-mono text-xs text-muted-foreground">high · 96%</span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.markerDemoLabel}
        </span>
        <ThreadMarker marker={{ kind: 'compaction', text: copy.chat.markers.compaction }} />
        <ThreadMarker marker={{ kind: 'rewind', text: copy.chat.markers.rewind }} />
        <ThreadMarker
          marker={{
            kind: 'character-switch',
            text: copy.chat.markers.characterSwitch.replace(
              '{character}',
              'Sharma Ji Ka Beta',
            ),
          }}
        />
        <ThreadMarker marker={{ kind: 'level-switch', text: copy.chat.markers.levelSwitch }} />
        <ThreadMarker
          marker={{
            kind: 'quiz-done',
            text: copy.chat.markers.quizDone
              .replace('{score}', '4')
              .replace('{total}', '5')
              .replace('{rankLine}', copy.quiz.rankLines[2]),
          }}
        />
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.rewindDemoLabel}
        </span>
        <AssistantTurn
          message={KS_REWIND_MESSAGE}
          onRewind={() => toast(copy.kitchen.rewindSampleToast)}
        />
      </div>
    </div>
  )
}

const KS_TURN_USER_MESSAGE: NiniUIMessage = {
  id: 'ks-turn-chrome-user',
  role: 'user',
  parts: [{ type: 'text', text: copy.kitchen.turnChromeUserLong }],
  metadata: { createdAt: KS_TIME },
}

const KS_TURN_ASSISTANT_MESSAGE: NiniUIMessage = {
  id: 'ks-turn-chrome-assistant',
  role: 'assistant',
  parts: [{ type: 'text', text: copy.kitchen.turnChromeAssistantReply, state: 'done' }],
  metadata: { createdAt: KS_TIME + 120_000, personaId: 'kota-bhaiya' },
}

const KS_TURN_MARKER_THREAD: NiniUIMessage[] = [
  {
    id: 'ks-turn-marker-user-1',
    role: 'user',
    parts: [{ type: 'text', text: 'Entropy ka simple matlab bata de.' }],
    metadata: { createdAt: KS_TIME },
  },
  {
    id: 'ks-turn-marker-assistant-1',
    role: 'assistant',
    parts: [{ type: 'text', text: copy.kitchen.turnChromeMarkerAnswer, state: 'done' }],
    metadata: { createdAt: KS_TIME + 45_000, personaId: 'nini' },
  },
  {
    id: 'ks-turn-marker-compaction',
    role: 'assistant',
    parts: [
      {
        type: 'data-marker',
        data: { kind: 'compaction', text: copy.chat.markers.compaction },
      },
    ],
  },
]

function TurnChromeSamples() {
  const [markers, setMarkers] = useState<NiniUIMessage[]>(KS_TURN_MARKER_THREAD)
  const [runKey, setRunKey] = useState(0)
  const markerCountRef = useRef(0)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  const addMarker = () => {
    markerCountRef.current += 1
    const count = markerCountRef.current
    const isQuiz = count % 2 === 0
    const marker: NiniUIMessage = {
      id: `ks-turn-marker-new-${count}`,
      role: 'assistant',
      parts: [
        {
          type: 'data-marker',
          data: isQuiz
            ? {
                kind: 'quiz-done',
                text: copy.chat.markers.quizDone
                  .replace('{score}', '5')
                  .replace('{total}', '5')
                  .replace('{rankLine}', copy.quiz.rankLines[2]),
              }
            : {
                kind: 'character-switch',
                text: copy.chat.markers.characterSwitch.replace(
                  '{character}',
                  'Sharma Ji Ka Beta',
                ),
              },
        },
      ],
    }
    setMarkers((current) => [...current, marker])
  }

  const resetMarkers = () => {
    markerCountRef.current = 0
    setMarkers(KS_TURN_MARKER_THREAD)
    setRunKey((key) => key + 1)
  }

  return (
    <div data-slot="turn-chrome-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.turnChromeAssistantLabel}</span>
          <div className="min-w-0 rounded-lg border border-rule/60 bg-background p-3">
            <AssistantTurn
              message={KS_TURN_ASSISTANT_MESSAGE}
              onRegenerate={() => toast(copy.kitchen.turnChromeRetryToast)}
              onRewind={() => toast(copy.kitchen.rewindSampleToast)}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.turnChromeUserLabel}</span>
          <div className="min-w-0 rounded-lg border border-rule/60 bg-background p-3">
            <UserTurn
              message={KS_TURN_USER_MESSAGE}
              animate={false}
              onEdit={() => toast(copy.kitchen.turnChromeEditToast)}
            />
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.turnChromeNarrowLabel}</span>
          <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-3 rounded-lg border border-rule/60 bg-background p-3">
            <UserTurn
              message={KS_TURN_USER_MESSAGE}
              animate={false}
              onEdit={() => toast(copy.kitchen.turnChromeEditToast)}
            />
            <AssistantTurn
              message={KS_TURN_ASSISTANT_MESSAGE}
              onRegenerate={() => toast(copy.kitchen.turnChromeRetryToast)}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{copy.kitchen.turnChromeMarkerHistoryLabel}</span>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Button type="button" variant="outline" className="min-h-11" onClick={addMarker}>
              {copy.kitchen.turnChromeAddMarker}
            </Button>
            <Button type="button" variant="ghost" className="min-h-11" onClick={resetMarkers}>
              {copy.kitchen.turnChromeResetMarkers}
            </Button>
          </div>
          <div className="h-80 min-w-0 overflow-hidden rounded-lg border border-border bg-background">
            <MessageList key={runKey} messages={markers} className="h-full" />
          </div>
          <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.turnChromeMarkerNote}
          </p>
        </div>
      </div>

      <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
        {copy.kitchen.turnChromeEditorNote}
      </p>
    </div>
  )
}

const BRIDGE_DEMO_MESSAGES: NiniUIMessage[] = [
  {
    id: 'ks-bridge-user',
    role: 'user',
    parts: [{ type: 'text', text: copy.stamps.followUps.simpler }],
    metadata: { createdAt: KS_TIME + 20_000 },
  },
  {
    id: 'ks-bridge-reply',
    role: 'assistant',
    parts: [
      { type: 'text', text: copy.kitchen.feedbackBridgeSampleReply, state: 'done' },
    ],
    metadata: { createdAt: KS_TIME + 21_200, personaId: 'nini' },
  },
]

function FeedbackStampSamples() {
  const [feedback, setFeedback] = useState<Feedback | undefined>(undefined)
  const [replay, setReplay] = useState(0)
  const [bridgeKind, setBridgeKind] = useState<FeedbackBridgeKind>('simpler')
  const [bridgeVisible, setBridgeVisible] = useState(true)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  const handleChange = (next: Feedback) => {
    setFeedback(next)
    const pool =
      next === 'got-it'
        ? copy.stamps.toasts.gotIt
        : next === 'simpler'
          ? copy.stamps.toasts.simpler
          : copy.stamps.toasts.lost
    toast(pickLine(pool, `ks-feedback:${next}`))
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper p-3">
        <span className={labelClass}>{copy.kitchen.feedbackInteractiveLabel}</span>
        <FeedbackStamps
          messageId="ks-feedback"
          value={feedback}
          onChange={handleChange}
        />
        <span className={labelClass}>{copy.kitchen.feedbackPressedLabel}</span>
        <FeedbackStamps
          messageId="ks-feedback-pressed"
          value="got-it"
          onChange={() => undefined}
        />
        <span className={labelClass}>{copy.kitchen.feedbackUnpressedLabel}</span>
        <FeedbackStamps
          messageId="ks-feedback-unpressed"
          onChange={() => undefined}
        />
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={labelClass}>{copy.kitchen.feedbackLatestLabel}</span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setReplay((key) => key + 1)}
          >
            {copy.kitchen.feedbackReplayLabel}
          </Button>
        </div>
        <FeedbackStamps
          key={`ks-feedback-latest-${replay}`}
          messageId={`ks-feedback-latest-${replay}`}
          value={feedback}
          onChange={handleChange}
          animateIn
        />
        <span className={labelClass}>{copy.kitchen.feedbackHistoricalLabel}</span>
        <FeedbackStamps
          key={`ks-feedback-history-${replay}`}
          messageId="ks-feedback-history"
          value="got-it"
          onChange={() => undefined}
        />
        <span className={labelClass}>{copy.kitchen.feedbackBridgeLabel}</span>
        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
          <FeedbackBridge kind="simpler" />
          <FeedbackBridge kind="bouncer" />
        </div>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.feedbackBridgeNote}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={labelClass}>{copy.kitchen.feedbackBridgePreviewLabel}</span>
          {(['simpler', 'bouncer'] as const).map((kind) => (
            <Button
              key={kind}
              type="button"
              size="sm"
              variant={bridgeKind === kind ? 'tab' : 'outline'}
              aria-pressed={bridgeKind === kind}
              className="min-h-11 min-w-0 whitespace-normal"
              onClick={() => {
                setBridgeKind(kind)
                setBridgeVisible(true)
              }}
            >
              {copy.chat.bridge[kind]}
            </Button>
          ))}
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="min-h-11"
            aria-pressed={bridgeVisible}
            onClick={() => setBridgeVisible((current) => !current)}
          >
            {bridgeVisible
              ? copy.kitchen.feedbackBridgeHideLabel
              : copy.kitchen.feedbackBridgeShowLabel}
          </Button>
        </div>
        <div className="h-72 min-w-0 overflow-hidden rounded-xl border border-border bg-background">
          <MessageList
            messages={BRIDGE_DEMO_MESSAGES}
            bridge={bridgeVisible ? bridgeKind : null}
            className="h-full"
          />
        </div>
      </div>
    </div>
  )
}

function MasteryCueSamples() {
  const [replay, setReplay] = useState(0)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  return (
    <div data-slot="mastery-cue-samples" className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-paper p-3">
        <span className={labelClass}>{copy.kitchen.masteryCueForcedLabel}</span>
        <div className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2">
          {(['shaky', 'learning', 'solid'] as const).map((status) => (
            <MasteryCue
              key={status}
              preview={{ concept: copy.kitchen.masteryCueSampleConcept, status }}
            />
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={labelClass}>{copy.kitchen.masteryCueAutoFadeLabel}</span>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setReplay((key) => key + 1)}
          >
            {copy.kitchen.masteryCueReplayLabel}
          </Button>
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-rule/60 bg-background p-3">
          <FeedbackStamps
            messageId="ks-mastery-cue-stamps"
            value="got-it"
            onChange={() => undefined}
          />
          <MasteryCue
            key={`ks-mastery-cue-fade-${replay}`}
            preview={{
              concept: copy.kitchen.masteryCueSampleConcept,
              status: 'learning',
              autoHide: true,
            }}
          />
        </div>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.masteryCueNote}
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className={labelClass}>{copy.kitchen.masteryCueLongLabel}</span>
        <div className="w-[320px] max-w-full min-w-0 rounded-lg border border-rule/60 bg-paper p-3">
          <MasteryCue
            preview={{
              concept: copy.kitchen.masteryCueLongConcept,
              status: 'solid',
            }}
          />
        </div>
      </div>
    </div>
  )
}

function IdleNudgeSample() {
  const text =
    pickNudge({
      personaId: 'nini',
      soul: DEMO_SOUL,
      seen: new Set<string>(),
    }) ?? copy.kitchen.nudgeSampleLabel
  const header = pickLine(copy.chat.idleNudges, `ks-nudge:${text}`, {
    name: DEMO_SOUL.name,
  })
  const longHeader = pickLine(copy.chat.idleNudges, 'ks-nudge-long', {
    name: DEMO_SOUL.name,
  })
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  return (
    <div data-slot="idle-nudge-samples" className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border border-border bg-background p-3 pb-8">
          <span className={labelClass}>{copy.kitchen.nudgeSampleLabel}</span>
          <IdleNudgeBubble
            text={text}
            header={header}
            onTap={() => toast(copy.kitchen.nudgeSampleToast.replace('{text}', text))}
            onDismiss={() => toast(copy.kitchen.nudgeDismissToast)}
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2 overflow-hidden rounded-xl border border-border bg-background p-3 pb-8">
          <span className={labelClass}>{copy.kitchen.nudgeLongLabel}</span>
          <IdleNudgeBubble
            text={copy.kitchen.nudgeLongSample}
            header={longHeader}
            onTap={() =>
              toast(
                copy.kitchen.nudgeSampleToast.replace('{text}', copy.kitchen.nudgeLongSample),
              )
            }
            onDismiss={() => toast(copy.kitchen.nudgeDismissToast)}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.kitchen.nudgeFloatLabel}</span>
        <FloatingNoteProvider>
          <div
            data-slot="ks-floating-note-demo"
            className="relative min-w-0 rounded-xl border border-border bg-background px-4 pt-36 pb-3 sm:px-6"
          >
            <div className="relative mx-auto w-full max-w-(--chat-width) min-w-0">
              <FloatingNoteArea>
                <div className="pointer-events-auto min-w-0">
                  <IdleNudgeBubble
                    text={text}
                    header={header}
                    onTap={() => toast(copy.kitchen.nudgeSampleToast.replace('{text}', text))}
                    onDismiss={() => toast(copy.kitchen.nudgeDismissToast)}
                  />
                </div>
              </FloatingNoteArea>
              <div
                aria-hidden="true"
                data-slot="ks-floating-composer-mock"
                className="flex min-h-11 items-center rounded-lg border border-input bg-card px-3 font-hand text-sm text-muted-foreground"
              >
                {copy.kitchen.nudgeComposerMock}
              </div>
            </div>
          </div>
        </FloatingNoteProvider>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.kitchen.nudgeSlotNote}
        </p>
      </div>
    </div>
  )
}

function NotificationAskSample() {
  const copyTone = useSettings((state) => state.copyTone)
  const body =
    copyTone === 'seedha'
      ? (copy.notifications.promptBody[0] ?? '')
      : pickLine(copy.notifications.promptBody, 'ks-notification-ask')
  const handlers = {
    onAllow: () => toast(copy.kitchen.notificationAskAllowToast),
    onLater: () => toast(copy.kitchen.notificationAskLaterToast),
    onDismiss: () => toast(copy.kitchen.notificationAskDismissToast),
  }
  const labelClass = 'font-hand text-xs font-bold text-muted-foreground'
  const cardClass =
    'flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3'
  return (
    <div
      data-slot="notification-ask-samples"
      className="grid min-w-0 gap-4 lg:grid-cols-2"
    >
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.notificationAskSampleLabel}</span>
        <NotificationAskNote body={body} {...handlers} />
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.notificationAskNarrowLabel}</span>
        <div className="w-[288px] max-w-full min-w-0">
          <NotificationAskNote body={body} {...handlers} />
        </div>
      </div>
      <div className={cardClass}>
        <span className={labelClass}>{copy.kitchen.notificationAskCompactLabel}</span>
        <div className="w-[390px] max-w-full min-w-0 px-4">
          <NotificationAskNote body={body} compact {...handlers} />
        </div>
      </div>
    </div>
  )
}

function CharacterStudioSamples() {
  const builtIn =
    BUILT_IN_PERSONAS.find((persona) => persona.id === 'jugaadu-senior') ??
    BUILT_IN_PERSONAS[0]
  const [draft, setDraft] = useState(() => personaToDraft(builtIn))
  const [importOpen, setImportOpen] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState<string | null>(null)
  const [importFileName, setImportFileName] = useState<string | null>(null)
  const customSample: PersonaConfig = {
    ...builtIn,
    id: 'ks-custom-character',
    name: 'Mess Menu Senior',
    emoji: '🍛',
    builtIn: false,
    accent: 1,
    tagline: 'Har formula ko mess ke menu se samjhata hai.',
  }
  const secondCustom: PersonaConfig = {
    ...customSample,
    id: 'ks-custom-character-second',
    name: 'Physics Wali Didi',
    emoji: '🧲',
    accent: 0,
    style: 'step-by-step',
    tagline: '',
  }
  const longSample: PersonaConfig = {
    ...customSample,
    id: 'ks-custom-character-long',
    name: 'Raat Ke Do Baje Wala Organic Chemistry Senior',
    accent: 2,
    style: 'story',
    sarcasm: 5,
    tagline:
      'Har reaction mechanism ko hostel ki late-night maggi story se samjhata hai, aur exam se pehle ek chhota mnemonic bhi deta hai.',
  }
  const noop = () => undefined
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'
  const uploadedAvatar = `data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="gold"/><circle cx="32" cy="24" r="12" fill="dimgray"/><path d="M14 56c2-12 10-17 18-17s16 5 18 17z" fill="dimgray"/></svg>',
  )}`
  const emptyCast =
    BUILT_IN_PERSONAS.find((persona) => persona.id === 'sharma-ji-ka-beta') ??
    BUILT_IN_PERSONAS[0]
  const activePersona = useActivePersona()
  const uploadedSample: PersonaConfig = {
    ...customSample,
    id: 'ks-custom-uploaded-avatar',
    name: 'Photo Wali Teacher',
    emoji: '🧑‍🏫',
    avatar: uploadedAvatar,
    builtIn: false,
  }
  const longPreviewDraft: PersonaDraft = {
    ...draft,
    name: 'Raat Ke Do Baje Wala Organic Chemistry Senior',
    tagline:
      'Har reaction mechanism ko hostel ki late-night maggi story se samjhata hai, aur exam se pehle ek chhota mnemonic bhi deta hai.',
    style: 'story',
    sarcasm: 5,
    accent: 2,
  }
  return (
    <div data-slot="character-studio-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenCastLabel}</span>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <CharacterCreateCard />
          <CharacterCard
            persona={BUILT_IN_PERSONAS[0]}
            isDefault
            onSetDefault={noop}
            onDuplicate={noop}
            onDelete={noop}
          />
          <CharacterCard
            persona={builtIn}
            onSetDefault={noop}
            onDuplicate={noop}
            onDelete={noop}
          />
          <CharacterCard
            persona={customSample}
            isDefault
            onSetDefault={noop}
            onDuplicate={noop}
            onDelete={noop}
          />
          <CharacterCard
            persona={secondCustom}
            onSetDefault={noop}
            onDuplicate={noop}
            onDelete={noop}
          />
        </div>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.kitchenCreateLabel}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenLongLabel}</span>
        <div className="w-full max-w-[320px] min-w-0">
          <CharacterCard
            persona={longSample}
            onSetDefault={noop}
            onDuplicate={noop}
            onDelete={noop}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenEmptyLabel}</span>
        <CharacterCustomEmptyHint
          onImport={() => {
            setImportError(null)
            setImportOpen(true)
          }}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenLoadingLabel}</span>
        <CharacterCustomLoadingHint />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenEmptyStateLabel}</span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <EmptyState
            mood="peek"
            persona={emptyCast}
            title={copy.chats.emptyTitle}
            description={copy.chats.emptyDescription}
            actions={<Button className="min-h-11 px-4">{copy.sidebar.newChat}</Button>}
          />
          <EmptyState
            mood="peek"
            persona={uploadedSample}
            title={copy.empty.library}
            description={copy.library.emptyDescription}
            actions={<Button className="min-h-11 px-4">{copy.library.upload}</Button>}
          />
        </div>
        <span className={labelClass}>{copy.characters.kitchenActiveEmptyLabel}</span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <EmptyState
            mood="peek"
            persona={activePersona}
            title={copy.empty.library}
            description={copy.library.emptyDescription}
            actions={<Button className="min-h-11 px-4">{copy.library.upload}</Button>}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenImportLabel}</span>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.kitchenImportHint}
        </p>
        <div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 px-3"
            onClick={() => {
              setImportError(null)
              setImportOpen(true)
            }}
          >
            {copy.characters.kitchenImportOpen}
          </Button>
        </div>
        <CharacterImportDialog
          open={importOpen}
          onOpenChange={(open) => {
            setImportOpen(open)
            if (!open) {
              setImportText('')
              setImportError(null)
              setImportFileName(null)
            }
          }}
          importText={importText}
          onImportTextChange={(value) => {
            setImportText(value)
            if (importError) setImportError(null)
          }}
          importError={importError}
          onDismissError={() => setImportError(null)}
          importFileName={importFileName}
          onFileChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            void file
              .text()
              .then((text) => {
                setImportText(text)
                setImportFileName(file.name)
                setImportError(null)
              })
              .catch(() => setImportError(copy.characters.importFileReadFailed))
          }}
          importing={false}
          onSubmit={() => {
            if (importText.trim().length === 0) {
              setImportError(copy.characters.importEmpty)
              return
            }
            toast.success(
              copy.characters.kitchenImportToast.replace(
                '{name}',
                copy.characters.preview.fallbackName,
              ),
            )
            setImportOpen(false)
            setImportText('')
            setImportFileName(null)
          }}
          onCancel={() => {
            setImportOpen(false)
            setImportText('')
            setImportError(null)
            setImportFileName(null)
          }}
        />
      </div>
      <textarea
        aria-label="Kitchen sink preview draft soul"
        value={draft.soul}
        onChange={(event) =>
          setDraft((previous) => ({ ...previous, soul: event.target.value }))
        }
        className="min-h-20 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base"
      />
      <div className="flex min-w-0 flex-col gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className={labelClass}>{copy.characters.kitchenPreviewLabel}</span>
          <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.characters.kitchenPreviewHint}
          </p>
        </div>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="w-full max-w-[26rem] min-w-0">
            <CharacterPreview draft={draft} />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className={labelClass}>
              {copy.characters.kitchenPreviewPhoneLabel}
            </span>
            <div className="w-full max-w-[320px] min-w-0">
              <CharacterPreview
                draft={longPreviewDraft}
                onBackToBuild={() =>
                  toast(
                    copy.characters.kitchenEditorToast.replace(
                      '{action}',
                      copy.characters.preview.backToBuild,
                    ),
                  )
                }
              />
            </div>
          </div>
        </div>
      </div>
      <CharacterEditorSamples />
    </div>
  )
}

function CharacterEditorSamples() {
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'
  const remixBase =
    BUILT_IN_PERSONAS.find((persona) => persona.id === 'jugaadu-senior') ??
    BUILT_IN_PERSONAS[0]
  const [section, setSection] = useState<EditorSectionId>('basics')
  const [draft, setDraft] = useState<PersonaDraft>(() => ({
    ...createBlankPersonaDraft(),
    name: 'Mess Menu Senior',
    emoji: '🍛',
    avatar: PERSONA_AVATAR_PRESETS[0],
    tagline: 'Har formula ko mess ke menu se samjhata hai.',
    soul: 'Ek senior jo har formula ko hostel ke mess menu se samjhata hai, sarkastic par jab atakta hai toh haath pakad leta hai.',
    analogyWorlds: ['rasoi', 'hostel life', 'cricket'],
    catchphrases: ['Thali lagao, concept clear.'],
    greeting: 'Aaja, aaj ka menu simple hai: pehle concept, phir mazaa.',
    accent: 1,
  }))
  const errors = useMemo(() => validatePersonaDraft(draft), [draft])
  const previewPersona = useMemo(
    () => previewPersonaFromDraft(draft, 'ks-editor-preview'),
    [draft],
  )
  const nameInvalid = Boolean(errors.name) && draft.name.length > 0
  const emojiInvalid = Boolean(errors.emoji) && draft.emoji.length > 0
  const basicsError =
    nameInvalid || emojiInvalid || Boolean(errors.avatar || errors.tagline)
  const statuses: Record<EditorSectionId, EditorSectionStatus> = {
    basics: getSectionStatus(draft, 'basics', basicsError),
    soul: getSectionStatus(draft, 'soul', Boolean(errors.soul)),
    teaching: getSectionStatus(draft, 'teaching', Boolean(errors.analogyWorlds)),
    signature: getSectionStatus(
      draft,
      'signature',
      Boolean(errors.catchphrases || errors.greeting),
    ),
  }
  const longPersona = useMemo(
    () =>
      previewPersonaFromDraft(
        {
          ...draft,
          name: 'Raat Ke Do Baje Wala Organic Chemistry Senior',
          greeting:
            'Aaja beta, aaj reaction mechanism ko hostel ki late-night maggi story se samjhenge, aur exam se pehle ek chhota mnemonic bhi milega.',
          catchphrases: [
            'Electron ne bhi itna drama nahi kiya jitna ye mechanism karta hai.',
            'Pehle nucleophile ko chai pilao, phir reaction shuru karo.',
          ],
        },
        'ks-editor-long',
      ),
    [draft],
  )
  const logAction = (action: string) => {
    toast(copy.characters.kitchenEditorToast.replace('{action}', action))
  }
  const pickAvatar = (avatar: string | undefined) => {
    setDraft((previous) => ({ ...previous, avatar }))
  }
  const removeAvatar = () => {
    setDraft((previous) => {
      const next = { ...previous }
      delete next.avatar
      return next
    })
  }
  const avatarLabelId = 'ks-editor-avatar-label'

  return (
    <div data-slot="editor-build-room-samples" className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-1">
        <span className={labelClass}>{copy.characters.kitchenEditorLabel}</span>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.characters.kitchenEditorHint}
        </p>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className={labelClass}>{copy.characters.kitchenEditorRoomLabel}</span>
          <EditorBuildRoom
            section={section}
            onSectionChange={setSection}
            statuses={statuses}
          >
            <TabsContent value="basics" className="min-w-0">
              <div className="flex min-w-0 flex-col gap-2">
                <span
                  id={avatarLabelId}
                  className="font-hand text-sm leading-none font-bold text-foreground"
                >
                  {copy.characters.editor.avatarLabel}
                </span>
                <EditorAvatarPicker
                  avatar={draft.avatar}
                  inputId="ks-editor-avatar"
                  labelId={avatarLabelId}
                  previewPersona={previewPersona}
                  onPickAvatar={pickAvatar}
                  onRemoveAvatar={removeAvatar}
                  onFile={() => logAction('Avatar upload')}
                />
              </div>
            </TabsContent>
            <TabsContent value="soul" className="min-w-0">
              <p className="min-w-0 rounded-lg border border-dashed border-foreground/25 bg-card/40 p-3 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                {draft.soul}
              </p>
              <p className="mt-2 min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                {copy.characters.editor.soulHint}
              </p>
            </TabsContent>
            <TabsContent value="teaching" className="min-w-0">
              <div className="flex min-w-0 flex-col gap-1">
                <p className="min-w-0 font-hand text-sm font-bold text-foreground wrap-break-word">
                  {copy.onboarding.styleOptions[draft.style].label}
                </p>
                <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
                  {copy.onboarding.styleOptions[draft.style].demo}
                </p>
                <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
                  {copy.characters.editor.sarcasmGuardrail}
                </p>
              </div>
            </TabsContent>
            <TabsContent value="signature" className="min-w-0">
              <PersonaSummaryCard persona={previewPersona} />
            </TabsContent>
          </EditorBuildRoom>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <span className={labelClass}>{copy.characters.kitchenEditorNoteLabel}</span>
            <EditorSourceNote
              base={remixBase}
              sourceName={remixBase.name}
              builtInRoute
            />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className={labelClass}>{copy.characters.kitchenEditorBarLabel}</span>
            <div className="w-full max-w-[320px] min-w-0 overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper shadow-ink">
              <EditorActionBar
                sticky={false}
                className="mx-0 mt-0 rounded-b-xl sm:mx-0"
                saveLabel={copy.characters.editor.saveNew}
                saving={false}
                canDelete
                deleting={false}
                onSave={() => logAction('Save')}
                onDelete={() => logAction('Delete')}
              />
            </div>
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className={labelClass}>{copy.characters.kitchenEditorLongLabel}</span>
        <div className="w-full max-w-[320px] min-w-0">
          <PersonaSummaryCard persona={longPersona} />
        </div>
      </div>
    </div>
  )
}

function ProfileSamples() {
  const { reduced } = useMotionPrefs()
  const personas = usePersonas()
  const [draft, setDraft] = useState<Soul>(KS_PROFILE_SOUL)
  const [nameError, setNameError] = useState<string | null>(null)
  const [buddy, setBuddy] = useState(DEFAULT_PERSONA_ID)
  const [longDraft, setLongDraft] = useState<Soul>(KS_LONG_PROFILE_SOUL)
  const [longBuddy, setLongBuddy] = useState(KS_LONG_PROFILE_PERSONA.id)

  const handleNameChange = (value: string) => {
    const next = value.slice(0, LIMITS.soul.name)
    setDraft((previous) => ({ ...previous, name: next }))
    setNameError(next.trim().length === 0 ? copy.settings.profile.nameEmpty : null)
  }
  const handleCommit = (patch: Partial<Soul>) => {
    setDraft((previous) => ({ ...previous, ...patch }))
    setNameError(null)
  }

  const introToast = () => toast(copy.kitchen.profileIntroSampleToast)

  return (
    <div className="flex min-w-0 flex-col gap-5" data-slot="settings-profile-samples">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.profileTitle}
        </h3>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.profileDescription}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.profileLiveLabel}
        </h4>
        <div className="w-full max-w-[760px] min-w-0">
          <ProfileForm
            draft={draft}
            nameError={nameError}
            reduced={reduced}
            personas={personas.all}
            defaultPersonaId={buddy}
            onNameChange={handleNameChange}
            onNameBlur={() => undefined}
            onCommit={handleCommit}
            onBuddyChange={setBuddy}
            onIntro={introToast}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.profileLongLabel}
        </h4>
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <ProfileForm
            draft={longDraft}
            nameError={null}
            reduced={reduced}
            personas={[...personas.all, KS_LONG_PROFILE_PERSONA]}
            defaultPersonaId={longBuddy}
            onNameChange={(value) =>
              setLongDraft((previous) => ({
                ...previous,
                name: value.slice(0, LIMITS.soul.name),
              }))
            }
            onNameBlur={() => undefined}
            onCommit={(patch) => setLongDraft((previous) => ({ ...previous, ...patch }))}
            onBuddyChange={setLongBuddy}
            onIntro={introToast}
          />
        </div>
      </div>
    </div>
  )
}

function SavedIndicatorSample() {
  const { saved, flash } = useSavedNotice()
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-3">
      <Button type="button" variant="outline" className="min-h-11" onClick={flash}>
        {copy.kitchen.settingsSavedSample}
      </Button>
      <SavedIndicator visible={saved} />
    </div>
  )
}

const KS_LEARN_PROBE: LearnProbe = {
  question: 'Physics ke sawaalon mein tujhe kaise samajhna sabse aasan lagta hai?',
  scope: 'folder',
  kind: 'preference',
  options: [
    {
      id: 'opt-1',
      label: 'Pehle diagram ya picture',
      insight: 'Physics mein pehle diagram ya picture se samajhna pasand hai, phir steps.',
    },
    {
      id: 'opt-2',
      label: 'Seedha formula, phir steps',
      insight: 'Formula pehle chahiye, phir usko step-by-step todna pasand hai.',
    },
    {
      id: 'opt-3',
      label: 'Roz ke real-life example',
      insight: 'Roz ke real-life examples se concept jaldi yaad rehta hai.',
    },
  ],
}

const KS_LEARN_FOLDER_NAMES: Record<string, string> = { 'ks-folder-physics': 'Physics' }
const KS_LEARN_THREAD_TITLES: Record<string, string> = { 'ks-thread-newton': 'Newton ke laws' }

const sortPreviewLearnNotes = (items: readonly LearnNote[]): LearnNote[] =>
  [...items].sort(
    (a, b) =>
      Number(b.pinned) - Number(a.pinned) ||
      b.updatedAt - a.updatedAt ||
      a.id.localeCompare(b.id),
  )

const KS_LEARN_NOTES: readonly LearnNote[] = sortPreviewLearnNotes([
  {
    id: 'ks-learn-1',
    text: 'Physics mein pehle diagram ya picture se samajhna pasand hai, phir steps.',
    kind: 'preference',
    scope: 'folder',
    scopeId: 'ks-folder-physics',
    source: 'probe',
    pinned: true,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
  {
    id: 'ks-learn-2',
    text: 'Formula yaad karne se pehle ek chhota real-life example chahiye.',
    kind: 'preference',
    scope: 'global',
    source: 'probe',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
  {
    id: 'ks-learn-3',
    text: 'Is chapter mein numerical steps ek-ek line mein chahiye.',
    kind: 'preference',
    scope: 'thread',
    scopeId: 'ks-thread-newton',
    source: 'probe',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
  {
    id: 'ks-learn-4',
    text: 'Exam se ek hafta pehle sirf trap aur PYQ wale sawaal chahiye.',
    kind: 'goal',
    scope: 'global',
    source: 'user',
    pinned: false,
    createdAt: KS_TIME,
    updatedAt: KS_TIME,
  },
])

function useLearnBoardPreview(initial: readonly LearnNote[], withToast: boolean) {
  const [notes, setNotes] = useState<LearnNote[]>(() => sortPreviewLearnNotes(initial))
  const nextIdRef = useRef(1)
  const manager = copy.settings.learnings.manager
  const sampleToast = (action: string) => {
    if (!withToast) return
    toast(copy.kitchen.learnBoardSampleToast.replace('{action}', action))
  }

  return {
    notes,
    onAdd: async (input: { text: string; kind: MemoryKind }): Promise<LearnNote | null> => {
      const now = Date.now()
      const note: LearnNote = {
        id: `ks-learn-new-${nextIdRef.current++}`,
        text: input.text,
        kind: input.kind,
        scope: 'global',
        source: 'user',
        pinned: false,
        createdAt: now,
        updatedAt: now,
      }
      setNotes((previous) => sortPreviewLearnNotes([...previous, note]))
      sampleToast(manager.addDone)
      return note
    },
    onUpdateText: async (id: string, text: string): Promise<LearnNote | null> => {
      const existing = notes.find((note) => note.id === id)
      if (!existing) return null
      const updated: LearnNote = { ...existing, text, updatedAt: Date.now() }
      setNotes((previous) =>
        sortPreviewLearnNotes(previous.map((note) => (note.id === id ? updated : note))),
      )
      return updated
    },
    onTogglePin: async (note: LearnNote): Promise<LearnNote | null> => {
      const existing = notes.find((entry) => entry.id === note.id)
      if (!existing) return null
      const updated: LearnNote = {
        ...existing,
        pinned: !existing.pinned,
        updatedAt: Date.now(),
      }
      setNotes((previous) =>
        sortPreviewLearnNotes(previous.map((entry) => (entry.id === note.id ? updated : entry))),
      )
      return updated
    },
    onDelete: async (note: LearnNote): Promise<boolean> => {
      setNotes((previous) => previous.filter((entry) => entry.id !== note.id))
      sampleToast(manager.deleted)
      return true
    },
    onWipe: async (): Promise<number | null> => {
      const count = notes.length
      setNotes([])
      sampleToast(manager.wiped)
      return count
    },
  }
}

function LearnProbePreview() {
  const [saved, setSaved] = useState<LearnProbeSaved | null>(null)
  return (
    <LearnProbeCard
      probe={KS_LEARN_PROBE}
      folderName="Physics"
      saved={saved}
      onPick={(option) => {
        setSaved({
          noteId: 'ks-learn-preview',
          optionId: option.id,
          insight: option.insight,
          scope: KS_LEARN_PROBE.scope,
        })
        toast(copy.kitchen.learnProbeSavedToast)
      }}
      onDismiss={() => toast(copy.kitchen.learnProbeDismissToast)}
      onUndo={() => {
        setSaved(null)
        toast(copy.learn.undone)
      }}
      animateIn
    />
  )
}

function LearnSamples() {
  const sample = useLearnBoardPreview(KS_LEARN_NOTES, true)
  const empty = useLearnBoardPreview([], true)
  const longProbe: LearnProbe = {
    ...KS_LEARN_PROBE,
    scope: 'thread',
    options: [
      {
        ...KS_LEARN_PROBE.options[0]!,
        label: 'Pehle ek chhota diagram ya picture dikhao, phir formula ke steps',
      },
      {
        ...KS_LEARN_PROBE.options[2]!,
        label: 'Roz ke real-life example se shuru karo, phir exam wala sawaal',
      },
    ],
  }

  return (
    <div data-slot="learn-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.learnTitle}
        </h3>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.learnDescription}
        </p>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.learnProbeLabel}
          </span>
          <LearnProbePreview />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.learnProbeSavedLabel}
          </span>
          <LearnProbeCard
            probe={KS_LEARN_PROBE}
            folderName="Physics"
            saved={{
              noteId: 'ks-learn-saved',
              optionId: 'opt-1',
              insight: KS_LEARN_PROBE.options[0]?.insight ?? '',
              scope: 'folder',
            }}
            onUndo={() => toast(copy.learn.undone)}
            animateIn={false}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.learnProbeLongLabel}
        </span>
        <div className="w-[320px] max-w-full min-w-0">
          <LearnProbeCard
            probe={longProbe}
            saved={{
              noteId: 'ks-learn-long',
              optionId: 'opt-1',
              insight: 'Physics mein pehle diagram ya picture se samajhna pasand hai, phir steps.',
              scope: 'thread',
            }}
            onUndo={() => toast(copy.learn.undone)}
            animateIn={false}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.learnBoardLabel}
        </span>
        <div className="w-full max-w-[760px] min-w-0">
          <LearnBoard
            notes={sample.notes}
            folderNames={KS_LEARN_FOLDER_NAMES}
            threadTitles={KS_LEARN_THREAD_TITLES}
            onAdd={sample.onAdd}
            onUpdateText={sample.onUpdateText}
            onTogglePin={sample.onTogglePin}
            onDelete={sample.onDelete}
            onWipe={sample.onWipe}
          />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.learnBoardEmptyLabel}
          </span>
          <div className="w-full max-w-md min-w-0">
            <LearnBoard
              notes={empty.notes}
              folderNames={KS_LEARN_FOLDER_NAMES}
              threadTitles={KS_LEARN_THREAD_TITLES}
              onAdd={empty.onAdd}
              onUpdateText={empty.onUpdateText}
              onTogglePin={empty.onTogglePin}
              onDelete={empty.onDelete}
              onWipe={empty.onWipe}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.learnPausedLabel}
          </span>
          <div className="w-full max-w-md min-w-0">
            <LearnPausedNote />
          </div>
        </div>
      </div>
    </div>
  )
}

const KS_IMPORT_RECEIPT: ImportSummary = {
  schemaVersion: 1,
  importedAt: 0,
  counts: {
    notebooks: 2,
    threads: 5,
    messages: 42,
    docs: 3,
    chunks: 18,
    personas: 1,
    quizzes: 2,
    soul: 1,
    memories: 4,
    learnNotes: 3,
    concepts: 3,
    progress: 9,
    studioFolders: 1,
    games: 1,
    cheatsheets: 1,
    visuals: 0,
    flashcards: 2,
  },
}

function SettingsDataSamples() {
  const kitchen = copy.kitchen
  const section = copy.settings.data
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word'
  const hintClass = 'min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word'
  const sampleToast = (action: string) =>
    toast(kitchen.settingsDataSampleToast.replace('{action}', action))
  const handleSampleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    event.target.value = ''
    sampleToast(section.importButton)
  }
  const MB = 1024 * 1024
  const khatraProps = {
    exporting: false,
    onBackupFirst: () => sampleToast(section.khatraZoneBackupButton),
    onDeleteChats: () => sampleToast(section.deleteChatsButton),
    onDeleteDocs: () => sampleToast(section.deleteDocsButton),
    onDeleteMemories: () => sampleToast(section.deleteMemoriesButton),
    onDeleteEverything: () => sampleToast(section.deleteEverythingButton),
  }
  return (
    <div data-slot="settings-data-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.settingsDataTitle}
        </h3>
        <p className={hintClass}>{kitchen.settingsDataDescription}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataStorageLabel}</h4>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <StorageMeterCard
            status="ready"
            usage={12 * MB}
            quota={200 * MB}
            health="ok"
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="ready"
            usage={172 * MB}
            quota={200 * MB}
            health="nearly-full"
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="ready"
            usage={196 * MB}
            quota={200 * MB}
            health="ok"
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="ready"
            usage={172 * MB}
            quota={200 * MB}
            health="ok"
            refreshing
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="error"
            usage={null}
            quota={null}
            health={null}
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="loading"
            usage={null}
            quota={null}
            health={null}
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
          <StorageMeterCard
            status="ready"
            usage={null}
            quota={null}
            health="unavailable"
            onRefresh={() => sampleToast(section.storageRefresh)}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataBackupLabel}</h4>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <BackupCard exporting={false} onExport={() => sampleToast(section.exportButton)} />
          <BackupCard exporting onExport={() => sampleToast(section.exportButton)} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataImportLabel}</h4>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <ImportCard
            importing={false}
            onFileChange={handleSampleFile}
            receipt={KS_IMPORT_RECEIPT}
          />
          <ImportCard importing onFileChange={handleSampleFile} receipt={null} />
        </div>
        <p className={hintClass}>{kitchen.settingsDataReceiptNote}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataImportNarrowLabel}</h4>
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <ImportCard
            importing={false}
            onFileChange={handleSampleFile}
            receipt={KS_IMPORT_RECEIPT}
          />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataRouteLabel}</h4>
        <div className="w-full max-w-[760px] min-w-0">
          <PrivacyCard />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataKhatraLabel}</h4>
        <div className="w-full max-w-[760px] min-w-0">
          <KhatraZoneCard {...khatraProps} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataKhatraNarrowLabel}</h4>
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <KhatraZoneCard {...khatraProps} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataAboutLabel}</h4>
        <div className="w-full max-w-[760px] min-w-0">
          <AboutCreatorNote />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className={labelClass}>{kitchen.settingsDataAboutNarrowLabel}</h4>
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <AboutCreatorNote />
        </div>
      </div>
    </div>
  )
}

function SettingsTask104Samples() {
  const sectionAppearance = copy.settings.appearance
  const sectionChat = copy.settings.chat
  const kitchen = copy.kitchen
  const highlighter = useSettings((state) => state.highlighter)
  const motion = useSettings((state) => state.motion)
  const [themeChoice, setThemeChoice] = useState<ThemeChoice>('rough-copy')
  const [fontScale, setFontScale] = useState<FontScale>('md')
  const [density, setDensity] = useState<Density>('cozy')
  const [chatWidth, setChatWidth] = useState<ChatWidth>('wide')
  const [paperStyle, setPaperStyle] = useState<PaperStyle>('ruled')
  const [tone, setTone] = useState<CopyTone>('masti')
  const [tier, setTier] = useState<TierId>('medium')
  const [goal, setGoal] = useState<DailyGoal>(50)
  const [noteChecked, setNoteChecked] = useState(true)
  const labelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word'
  const hintClass = 'min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word'

  return (
    <div
      data-slot="settings-live-preview-samples"
      className="flex min-w-0 flex-col gap-6"
    >
      <div className="flex min-w-0 flex-col gap-2" data-slot="appearance-preview-sample">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.appearancePreviewTitle}
        </h3>
        <p className={hintClass}>{kitchen.appearancePreviewDescription}</p>
        <span className={labelClass}>{kitchen.appearancePreviewLabel}</span>
        <div className="w-full max-w-[760px] min-w-0">
          <AppearanceLivePreview
            theme={themeChoice}
            fontScale={fontScale}
            density={density}
            chatWidth={chatWidth}
            paperStyle={paperStyle}
            highlighter={highlighter}
            motion={motion}
          />
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={labelClass}>{sectionAppearance.fontSizeLabel}</span>
            <ChoiceGroup
              value={fontScale}
              onChange={setFontScale}
              options={[
                { value: 'sm', label: sectionAppearance.fontSizes.sm },
                { value: 'md', label: sectionAppearance.fontSizes.md },
                { value: 'lg', label: sectionAppearance.fontSizes.lg },
              ]}
              ariaLabel={sectionAppearance.fontSizeAria}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={labelClass}>{sectionAppearance.densityLabel}</span>
            <ChoiceGroup
              value={density}
              onChange={setDensity}
              options={[
                { value: 'cozy', label: sectionAppearance.densities.cozy },
                { value: 'compact', label: sectionAppearance.densities.compact },
              ]}
              ariaLabel={sectionAppearance.densityAria}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={labelClass}>{sectionAppearance.chatWidthLabel}</span>
            <ChoiceGroup
              value={chatWidth}
              onChange={setChatWidth}
              options={[
                { value: 'focused', label: sectionAppearance.chatWidths.focused },
                { value: 'wide', label: sectionAppearance.chatWidths.wide },
              ]}
              ariaLabel={sectionAppearance.chatWidthAria}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <span className={labelClass}>{sectionAppearance.paperStyleLabel}</span>
            <ChoiceGroup
              value={paperStyle}
              onChange={setPaperStyle}
              options={[
                { value: 'ruled', label: sectionAppearance.paperStyles.ruled },
                { value: 'plain', label: sectionAppearance.paperStyles.plain },
              ]}
              ariaLabel={sectionAppearance.paperStyleAria}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h4 className="font-hand text-sm font-bold text-muted-foreground">
            {kitchen.settingsThemeLabel}
          </h4>
          <ThemeCardGrid value={themeChoice} onChange={setThemeChoice} />
        </div>
        <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{kitchen.appearancePreviewNarrowLabel}</span>
          <AppearanceLivePreview
            theme={themeChoice}
            fontScale="lg"
            density="compact"
            chatWidth="focused"
            paperStyle="plain"
            highlighter={highlighter}
            motion={motion}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2" data-slot="chat-tone-sample-block">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.appearanceToneTitle}
        </h3>
        <p className={hintClass}>{kitchen.appearanceToneDescription}</p>
        <ChoiceGroup
          value={tone}
          onChange={setTone}
          options={[
            { value: 'masti', label: sectionChat.tones.masti.label },
            { value: 'seedha', label: sectionChat.tones.seedha.label },
          ]}
          ariaLabel={sectionChat.copyToneAria}
          className="w-fit"
        />
        <div className="w-full max-w-[760px] min-w-0">
          <ToneSamplePair value={tone} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2" data-slot="tier-shop-sample">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.tiersPreviewTitle}
        </h3>
        <p className={hintClass}>{kitchen.tiersPreviewDescription}</p>
        <TierShopCards value={tier} onChange={setTier} className="max-w-[760px]" />
      </div>

      <div className="flex min-w-0 flex-col gap-2" data-slot="goals-preview-sample">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.goalsPreviewTitle}
        </h3>
        <p className={hintClass}>{kitchen.goalsPreviewDescription}</p>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <DailyGoalControl value={goal} onChange={setGoal} />
            <GoalsSummary dailyGoal={goal} gamification totalPoints={180} />
          </div>
          <div className="flex min-w-0 flex-col gap-3">
            <ExamDatePreview
              examDate={dateKeyFromNow(40).slice(0, 7)}
              examGoal={copy.kitchen.profileLongGoal}
            />
            <ExamDatePreview examDate={localDateKey()} examGoal="NEET" />
            <ExamDatePreview examDate={dateKeyFromNow(-3)} />
          </div>
        </div>
        <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <span className={labelClass}>{kitchen.goalsLongLabel}</span>
          <DailyGoalControl value={goal} onChange={setGoal} />
          <ExamDatePreview
            examDate={dateKeyFromNow(40).slice(0, 7)}
            examGoal={copy.kitchen.profileLongGoal}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2" data-slot="browser-note-sample">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {kitchen.browserNoteTitle}
        </h3>
        <p className={hintClass}>{kitchen.browserNoteDescription}</p>
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          <BrowserNotificationsNote
            permission="default"
            checked={false}
            onEnable={() => toast(kitchen.browserNoteSampleToast)}
            onToggle={setNoteChecked}
          />
          <BrowserNotificationsNote
            permission="granted"
            checked={noteChecked}
            onEnable={() => undefined}
            onToggle={setNoteChecked}
          />
          <BrowserNotificationsNote
            permission="denied"
            checked={false}
            onEnable={() => undefined}
            onToggle={() => undefined}
          />
          <BrowserNotificationsNote
            permission="unsupported"
            checked={false}
            onEnable={() => undefined}
            onToggle={() => undefined}
          />
        </div>
      </div>
    </div>
  )
}

function SettingsSamples() {
  const hub = useSettingsHub()
  const [confirmOpen, setConfirmOpen] = useState(false)
  const longGroups = hub.groups.map((group) => ({
    ...group,
    sections: group.sections.map((section) => ({
      ...section,
      subtitle: copy.kitchen.settingsHubLongSubtitle,
    })),
  }))
  return (
    <SavedNoticeProvider>
      <div className="flex min-w-0 flex-col gap-5" data-slot="settings-samples">
        <div className="flex min-w-0 flex-col gap-3" data-slot="settings-hub-samples">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.settingsHubTitle}
            </h3>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {copy.kitchen.settingsHubDescription}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h4 className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.settingsHubLiveLabel}
            </h4>
            <div className="w-full max-w-md min-w-0">
              <SettingsHubList
                groups={hub.groups}
                name={hub.name}
                characterName={hub.characterName}
              />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h4 className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.settingsHubLongLabel}
            </h4>
            <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
              <SettingsHubList
                groups={longGroups}
                name={copy.kitchen.settingsHubLongName}
                characterName={copy.kitchen.settingsHubLongBuddy}
              />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <h4 className="font-hand text-sm font-bold text-muted-foreground">
              {copy.kitchen.settingsHubIndexLabel}
            </h4>
            <div className="w-60 max-w-full min-w-0">
              <SettingsHubIndex groups={hub.groups} currentId="appearance" sticky={false} />
            </div>
          </div>
        </div>
        <ProfileSamples />
        <SettingsTask104Samples />
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="font-hand text-sm font-bold text-muted-foreground">
            {copy.kitchen.settingsSavedLabel}
          </h3>
          <SavedIndicatorSample />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="font-hand text-sm font-bold text-muted-foreground">
            {copy.kitchen.settingsConfirmLabel}
          </h3>
          <Button
            type="button"
            variant="destructive"
            className="min-h-11 w-fit"
            onClick={() => setConfirmOpen(true)}
          >
            {copy.kitchen.settingsConfirmLabel}
          </Button>
          <ConfirmDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={copy.kitchen.settingsConfirmTitle}
            description={copy.kitchen.settingsConfirmDescription}
            confirmLabel={copy.kitchen.settingsConfirmAction}
            onConfirm={() => {
              setConfirmOpen(false)
              toast(copy.kitchen.settingsConfirmToast)
            }}
          />
        </div>
        <MemoryBoardSamples />
        <SettingsDataSamples />
      </div>
    </SavedNoticeProvider>
  )
}

function useMemoryBoardPreview(initial: readonly MemoryItem[], withToast: boolean) {
  const [notes, setNotes] = useState<MemoryItem[]>(() => sortPreviewMemories(initial))
  const nextIdRef = useRef(1)
  const manager = copy.settings.memory.manager
  const sampleToast = (action: string) => {
    if (!withToast) return
    toast(copy.kitchen.memoryBoardSampleToast.replace('{action}', action))
  }

  return {
    memories: notes,
    onAdd: async (input: { text: string; kind: MemoryKind }): Promise<MemoryItem | null> => {
      const now = Date.now()
      const item: MemoryItem = {
        id: `ks-board-new-${nextIdRef.current++}`,
        text: input.text,
        kind: input.kind,
        source: 'user',
        pinned: false,
        createdAt: now,
        updatedAt: now,
      }
      setNotes((previous) => sortPreviewMemories([...previous, item]))
      sampleToast(manager.addDone)
      return item
    },
    onUpdateText: async (id: string, text: string): Promise<MemoryItem | null> => {
      const existing = notes.find((item) => item.id === id)
      if (!existing) return null
      const updated: MemoryItem = { ...existing, text, updatedAt: Date.now() }
      setNotes((previous) =>
        sortPreviewMemories(previous.map((item) => (item.id === id ? updated : item))),
      )
      return updated
    },
    onTogglePin: async (item: MemoryItem): Promise<MemoryItem | null> => {
      const existing = notes.find((entry) => entry.id === item.id)
      if (!existing) return null
      const updated: MemoryItem = {
        ...existing,
        pinned: !existing.pinned,
        updatedAt: Date.now(),
      }
      setNotes((previous) =>
        sortPreviewMemories(previous.map((entry) => (entry.id === item.id ? updated : entry))),
      )
      return updated
    },
    onDelete: async (item: MemoryItem): Promise<boolean> => {
      setNotes((previous) => previous.filter((entry) => entry.id !== item.id))
      sampleToast(manager.deleted)
      return true
    },
    onWipe: async (): Promise<number | null> => {
      const count = notes.length
      setNotes([])
      sampleToast(manager.wiped)
      return count
    },
  }
}

function MemoryBoardSamples() {
  const sample = useMemoryBoardPreview(KS_MEMORY_BOARD_NOTES, true)
  const empty = useMemoryBoardPreview([], true)
  const long = useMemoryBoardPreview(KS_MEMORY_BOARD_LONG_NOTES, false)
  const [formText, setFormText] = useState<string>(copy.kitchen.memoryBoardLongNote)
  const [formKind, setFormKind] = useState<MemoryKind>('fact')
  const [editDraft, setEditDraft] = useState<string>(copy.kitchen.memoryBoardLongNote)
  const editNote = KS_MEMORY_BOARD_LONG_NOTES[0]
  const manager = copy.settings.memory.manager
  if (!editNote) return null

  return (
    <div data-slot="memory-board-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-1">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.memoryBoardTitle}
        </h3>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {copy.kitchen.memoryBoardDescription}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.settingsMemoryLabel}
        </h4>
        <div className="w-full max-w-[760px] min-w-0">
          <MemoryManager />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.memoryBoardSampleLabel}
        </h4>
        <div className="w-full max-w-[760px] min-w-0">
          <MemoryBoard {...sample} />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <h4 className="font-hand text-sm font-bold text-muted-foreground">
            {copy.kitchen.memoryBoardEmptyLabel}
          </h4>
          <div className="w-full max-w-md min-w-0">
            <MemoryBoard {...empty} />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h4 className="font-hand text-sm font-bold text-muted-foreground">
            {copy.kitchen.memoryBoardPausedLabel}
          </h4>
          <div className="w-full max-w-md min-w-0">
            <MemoryPausedNote />
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.memoryBoardLongLabel}
        </h4>
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <MemoryBoard {...long} />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <h4 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.memoryBoardFormsLabel}
        </h4>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
            <MemoryAddNoteForm
              text={formText}
              kind={formKind}
              error={null}
              autoFocus={false}
              onTextChange={setFormText}
              onKindChange={setFormKind}
              onSubmit={() =>
                toast(
                  copy.kitchen.memoryBoardSampleToast.replace('{action}', manager.addDone),
                )
              }
              onCancel={() => setFormText('')}
            />
          </div>
          <ul className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
            <MemoryNoteCard
              item={editNote}
              tapeSide="left"
              editing
              editText={editDraft}
              editError={null}
              onEditTextChange={setEditDraft}
              onStartEdit={() => undefined}
              onCancelEdit={() => setEditDraft(editNote.text)}
              onSaveEdit={() =>
                toast(
                  copy.kitchen.memoryBoardSampleToast.replace('{action}', manager.save),
                )
              }
              onTogglePin={() => undefined}
              onDelete={() => undefined}
            />
          </ul>
        </div>
      </div>
    </div>
  )
}

/**
 * Dev-only kitchen sink (docs/design-system.md §9): every variant, brand
 * skin, layout primitive and state, with theme / width / reduced-motion /
 * copy-tone switchers. Routed at `/dev/kitchen-sink` in DEV only (Task 2.3).
 */
function ksQuizQuestion(input: {
  id: string
  concept: string
  prompt: string
  texts: readonly [string, string, string, string]
  correctId: QuizOption['id']
  nudge: string
  explanation: string
  whyWrong?: string
}): QuizQuestion {
  const ids: readonly QuizOption['id'][] = ['a', 'b', 'c', 'd']
  const options: QuizOption[] = input.texts.map((text, index) => {
    const id = ids[index] ?? 'a'
    if (id === input.correctId) return { id, text }
    return {
      id,
      text,
      whyWrong: input.whyWrong ?? 'Ye common trap hai, dhyaan se soch.',
    }
  })
  return {
    id: input.id,
    concept: input.concept,
    prompt: input.prompt,
    options,
    correctId: input.correctId,
    nudge: input.nudge,
    explanation: input.explanation,
  }
}

const KS_QUIZ_QUESTION = ksQuizQuestion({
  id: 'ks-quiz-q1',
  concept: 'Light reaction',
  prompt: 'Light reaction mein **ATP** aur NADPH kahan banta hai?',
  texts: [
    'Thylakoid membrane mein',
    'Stroma mein',
    'Mitochondria ke matrix mein',
    'Nucleus ke andar',
  ],
  correctId: 'a',
  nudge: 'Soch: roshni absorb karne wala pigment kahan baitha hai?',
  explanation:
    'Thylakoid membrane mein photosystems light absorb karte hain aur **ATP + NADPH** banate hain. Calvin cycle stroma mein hota hai.',
  whyWrong: 'Ye common trap hai, roshni wala kaam kahan hota hai, wahi soch.',
})

const KS_QUIZ_LONG_QUESTION = ksQuizQuestion({
  id: 'ks-quiz-long',
  concept: 'Light reaction aur Calvin cycle ka exact location',
  prompt:
    'Photosynthesis ke **light reaction** mein ATP aur NADPH kahan banta hai, aur Calvin cycle usi energy ko kahan use karta hai?',
  texts: [
    'Thylakoid membrane ke andar, jahan photosystems roshni absorb karke electron transport chalate hain aur stroma ke liye energy bachate hain',
    'Stroma mein, jahan Calvin cycle ke enzymes pehle se baithe hue hain aur roshni seedha absorb karte hain',
    'Mitochondria ke matrix mein, jahan Krebs cycle ke saath saath ye dono molecules bante hain',
    'Nucleus ke andar, jahan DNA se seedha ATP aur NADPH copy hokar bahar aate hain',
  ],
  correctId: 'a',
  nudge: 'Soch: roshni absorb karne wale photosystems kahan baithe hain aur stroma se kaise judte hain?',
  explanation:
    'Light reaction thylakoid membrane mein hota hai aur ATP + NADPH banata hai. Calvin cycle stroma mein inhi molecules se glucose banata hai.',
  whyWrong: 'Ye common trap hai, roshni wala kaam kahan hota hai, wahi soch.',
})

const KS_REPORT_QUESTIONS: readonly QuizQuestion[] = [
  KS_QUIZ_QUESTION,
  ksQuizQuestion({
    id: 'ks-report-q2',
    concept: 'Calvin cycle',
    prompt: 'Calvin cycle chloroplast ke kis hisse mein chalta hai?',
    texts: ['Thylakoid mein', 'Stroma mein', 'Cytoplasm mein', 'Cell wall mein'],
    correctId: 'b',
    nudge: 'Roshni ke baad wala dark reaction kahan hota hai?',
    explanation: 'Calvin cycle stroma mein chalta hai aur glucose banata hai.',
  }),
  ksQuizQuestion({
    id: 'ks-report-q3',
    concept: 'Stomata',
    prompt: 'Stomata ka main kaam kya hai?',
    texts: [
      'Patti ko hara rang dena',
      'Sugar banana',
      'Gas exchange karna',
      'Paani banana',
    ],
    correctId: 'c',
    nudge: 'Patti ke chhote chhed kya andar-bahar aane dete hain?',
    explanation: 'Stomata se CO₂ andar aur O₂ bahar jaati hai, gas exchange.',
  }),
  ksQuizQuestion({
    id: 'ks-report-q4',
    concept: 'Chlorophyll',
    prompt: 'Chlorophyll kis rang ki roshni sabse zyada absorb karta hai?',
    texts: ['Hara', 'Peela', 'Safed', 'Neela-baingani'],
    correctId: 'd',
    nudge: 'Jo rang dikhta hai wahi reflect hota hai, absorbed nahi.',
    explanation: 'Chlorophyll blue-violet aur red roshni absorb karta hai; hara reflect karta hai.',
  }),
  ksQuizQuestion({
    id: 'ks-report-q5',
    concept: 'Limiting factor',
    prompt: 'Photosynthesis ka limiting factor kaun ban sakta hai?',
    texts: ['Roshni', 'Oxygen', 'Nitrogen', 'Glucose'],
    correctId: 'a',
    nudge: 'Jab ek cheez kam pade toh poora process ruk jaata hai, kaunsi?',
    explanation: 'Roshni, CO₂ ya paani, jo sabse kam pade, wahi limiting factor hai.',
  }),
]

const KS_REPORT_QUIZ: Quiz = {
  id: 'ks-report-quiz',
  title: 'Photosynthesis ka asli scene',
  topic: 'Photosynthesis',
  difficulty: 'theek-thaak',
  questions: [...KS_REPORT_QUESTIONS],
}

type KsQuizBandSample = {
  key: string
  firstTry: number
  hinted: number
  label: string
}

const KS_QUIZ_BAND_SAMPLES: readonly KsQuizBandSample[] = [
  { key: 'backbencher', firstTry: 1, hinted: 0, label: '20% · Backbencher Certified' },
  { key: 'average', firstTry: 2, hinted: 1, label: '50% · Average Enjoyer' },
  { key: 'topper', firstTry: 4, hinted: 0, label: '80% · Topper Material' },
  { key: 'sharma', firstTry: 5, hinted: 0, label: '100% · Sharma Ji Ka Beta Level' },
]

function ksRun(patch: Partial<QuizQuestionRun>): QuizQuestionRun {
  return { ...emptyQuestionRun(), ...patch }
}

function buildKsReportResults(sample: KsQuizBandSample): QuizQuestionResult[] {
  return KS_REPORT_QUIZ.questions.map((question, index) => {
    if (index < sample.firstTry) {
      return {
        question,
        missed: false,
        run: ksRun({
          revealed: true,
          correct: true,
          picked: question.correctId,
          awarded: 1,
        }),
      }
    }
    if (index < sample.firstTry + sample.hinted) {
      return {
        question,
        missed: false,
        run: ksRun({
          hinted: true,
          revealed: true,
          correct: true,
          picked: question.correctId,
          awarded: 0.5,
        }),
      }
    }
    const wrong = question.options.find((option) => option.id !== question.correctId)
    const wrongId = wrong?.id ?? 'a'
    return {
      question,
      missed: true,
      run: ksRun({
        attempts: 2,
        revealed: true,
        correct: false,
        picked: wrongId,
        wrongPicks: [wrongId, wrongId],
        awarded: 0,
      }),
    }
  })
}

function QuizLauncherSample() {
  const [difficulty, setDifficulty] = useState<QuizDifficulty>('theek-thaak')
  const [count, setCount] = useState<number>(LIMITS.quizCount.default)
  const [topic, setTopic] = useState('')

  return (
    <div data-slot="quiz-launcher-sample" className="flex w-full min-w-0 flex-col gap-4">
      <div className="flex w-full max-w-lg min-w-0 flex-col overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper text-foreground shadow-ink">
        <div className="flex min-w-0 items-start gap-3 border-b-2 border-foreground/80 px-4 py-3.5">
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
          >
            <ClipboardPenLineIcon className="size-5" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-hand text-[0.65rem] leading-none font-bold tracking-wide text-margin uppercase">
              {copy.quiz.formEyebrow}
            </span>
            <span className="min-w-0 font-display text-lg leading-tight wrap-break-word">
              {copy.quiz.launcherTitle}
            </span>
            <span className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {copy.quiz.setupDescription}
            </span>
          </div>
        </div>
        <div className="px-4 py-4">
          <QuizConfigForm
            difficulty={difficulty}
            onDifficultyChange={setDifficulty}
            count={count}
            onCountChange={setCount}
            topic={topic}
            onTopicChange={setTopic}
            focusConcepts={['Light reaction', 'Calvin cycle']}
            onSubmit={() => toast(copy.kitchen.quizSampleToast)}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-wrap items-center gap-3">
        <QuizLauncher threadId="ks-quiz-launcher" variant="general" />
        <span className="min-w-0 max-w-md font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          {copy.kitchen.quizLauncherLiveHint}
        </span>
      </div>

      <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizLauncherLongLabel}
        </span>
        <QuizLauncher
          threadId="ks-quiz-launcher-long"
          variant="general"
          initialTopic={copy.kitchen.quizLauncherLongConcept}
        />
      </div>
    </div>
  )
}

function QuizQuestionSamples() {
  const question = KS_QUIZ_QUESTION
  const states: readonly {
    key: string
    label: string
    run: QuizQuestionRun
    chitsEnabled?: boolean
  }[] = [
    { key: 'default', label: copy.kitchen.quizCardDefaultLabel, run: emptyQuestionRun() },
    { key: 'hint', label: copy.kitchen.quizCardHintLabel, run: ksRun({ hinted: true }) },
    {
      key: 'wrong',
      label: copy.kitchen.quizCardWrongLabel,
      run: ksRun({ attempts: 1, picked: 'b', wrongPicks: ['b'] }),
    },
    {
      key: 'correct',
      label: copy.kitchen.quizCardCorrectLabel,
      run: ksRun({ revealed: true, correct: true, picked: 'a', awarded: 1 }),
    },
    {
      key: 'wrong-twice',
      label: copy.kitchen.quizCardWrongTwiceLabel,
      run: ksRun({
        attempts: 2,
        revealed: true,
        picked: 'c',
        wrongPicks: ['b', 'c'],
      }),
    },
    {
      key: 'chits',
      label: copy.kitchen.quizCardChitsLabel,
      run: emptyQuestionRun(),
      chitsEnabled: true,
    },
  ]

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {states.map((state) => (
        <div key={state.key} className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {state.label}
          </span>
          <div className="flex min-h-96 min-w-0 flex-col overflow-x-clip rounded-xl border border-border bg-background p-3">
            <QuizQuestionCard
              question={question}
              index={1}
              total={5}
              run={state.run}
              chitsEnabled={state.chitsEnabled ?? false}
              onPick={() => undefined}
              onHint={() => undefined}
              onNext={() => toast(copy.kitchen.quizSampleToast)}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function QuizQuestionMotionSample() {
  const questions = [KS_QUIZ_QUESTION, KS_REPORT_QUESTIONS[1] ?? KS_QUIZ_QUESTION]
  const [index, setIndex] = useState(0)
  const question = questions[index] ?? KS_QUIZ_QUESTION

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.quizMotionLabel}
      </span>
      <div className="flex min-h-96 min-w-0 flex-col overflow-x-clip rounded-xl border border-border bg-background p-3">
        <QuizQuestionCard
          question={question}
          index={index}
          total={questions.length}
          run={emptyQuestionRun()}
          onPick={() => undefined}
          onHint={() => undefined}
          onNext={() => toast(copy.kitchen.quizSampleToast)}
        />
        <Button
          type="button"
          variant="outline"
          className="mt-3 min-h-11 self-start"
          onClick={() => setIndex((current) => (current + 1) % questions.length)}
        >
          {copy.kitchen.quizMotionNext}
        </Button>
      </div>
    </div>
  )
}

function QuizQuestionLongSample() {
  return (
    <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2">
      <span className="font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.quizCardLongLabel}
      </span>
      <div className="flex min-w-0 flex-col overflow-x-clip rounded-xl border border-border bg-background p-3">
        <QuizQuestionCard
          question={KS_QUIZ_LONG_QUESTION}
          index={2}
          total={10}
          run={emptyQuestionRun()}
          onPick={() => undefined}
          onHint={() => undefined}
          onNext={() => toast(copy.kitchen.quizSampleToast)}
        />
      </div>
    </div>
  )
}

function QuizChitSamples() {
  const question = KS_QUIZ_QUESTION
  const [dialogOpen, setDialogOpen] = useState(false)
  const [used, setUsed] = useState<ChitUsage>({ idea: false, fifty: false, answer: false })
  const [eliminated, setEliminated] = useState<QuizOption['id'][]>([])
  const correctOption = question.options.find((option) => option.id === question.correctId)

  const handleUse = (kind: ChitKind) => {
    if (kind === 'fifty') {
      const wrongIds = question.options
        .filter((option) => option.id !== question.correctId)
        .map((option) => option.id)
        .filter((id) => !eliminated.includes(id))
        .slice(0, 2)
      setEliminated((current) => [...new Set([...current, ...wrongIds])])
    }
    setUsed((current) => ({ ...current, [kind]: true }))
    toast(copy.kitchen.quizSampleToast)
  }

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizChitLabel}
        </span>
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-background p-3">
          <ChitSlip
            index={1}
            title={copy.quiz.chitsIdeaTitle}
            hint={copy.quiz.chitsIdeaHint}
            used={false}
            tone="sticky"
            icon={<LightbulbIcon aria-hidden="true" />}
            rotate="-rotate-[0.6deg]"
            onUse={() => toast(copy.kitchen.quizSampleToast)}
          />
          <ChitSlip
            index={2}
            title={copy.quiz.chitsFiftyTitle}
            hint={copy.quiz.chitsFiftyHint}
            used
            tone="hl1"
            icon={<ScissorsIcon aria-hidden="true" />}
            rotate="rotate-[0.4deg]"
          >
            {copy.quiz.chitsFiftyRevealed.replace('{letters}', 'C, D')}
          </ChitSlip>
          <ChitSlip
            index={3}
            title={copy.quiz.chitsAnswerTitle}
            hint={copy.quiz.chitsAnswerHint}
            used
            tone="hl2"
            icon={<KeyRoundIcon aria-hidden="true" />}
            rotate="-rotate-[0.5deg]"
          >
            {copy.quiz.chitsAnswerRevealed
              .replace('{letter}', 'A')
              .replace('{answer}', correctOption?.text ?? '')}
          </ChitSlip>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizChitDialogLabel}
        </span>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-background p-3">
          <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.kitchen.quizChitDialogHint}
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 self-start"
            onClick={() => setDialogOpen(true)}
          >
            <TicketIcon aria-hidden="true" />
            {copy.kitchen.quizChitDialogOpen}
          </Button>
        </div>
        <ChitsDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          question={question}
          used={used}
          eliminated={eliminated}
          onUse={handleUse}
        />
      </div>
    </div>
  )
}

function QuizScoreChipSample() {
  const [score, setScore] = useState(0)
  const total = 5
  const aria = copy.quiz.scoreChipAria
    .replace('{score}', formatQuizScore(score))
    .replace('{total}', String(total))

  return (
    <div className="flex min-w-0 flex-col gap-2">
      <span className="font-hand text-xs font-bold text-muted-foreground">
        {copy.kitchen.quizScoreChipLabel}
      </span>
      <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3">
        <QuizScoreChip
          score={score}
          total={total}
          ariaLabel={aria}
          className="border-foreground/50 px-2 py-1 text-foreground"
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() =>
            setScore((current) => Math.min(total, Math.round((current + 0.5) * 2) / 2))
          }
        >
          {copy.kitchen.quizScoreChipBump}
        </Button>
      </div>
    </div>
  )
}

function QuizExamChromeSamples() {
  const omrQuestions = ['ks-omr-1', 'ks-omr-2', 'ks-omr-3', 'ks-omr-4', 'ks-omr-5'].map(
    (id) => ({ id }),
  )
  const omrRuns = {
    'ks-omr-1': { revealed: true, correct: true },
    'ks-omr-2': { revealed: true, correct: false },
  }
  const calmTimeAria = copy.quiz.timeAria.replace('{time}', '00:28')
  const lowTimeAria = copy.quiz.timeAria.replace('{time}', '00:52')

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizTimerLabel}
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-border bg-background p-3">
          <ExamTimerChip elapsedLabel="00:28" timeAria={calmTimeAria} />
          <ExamTimerChip elapsedLabel="00:52" timeAria={lowTimeAria} low />
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizOmrLabel}
        </span>
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border-2 border-foreground/80 bg-paper p-3 text-foreground shadow-ink">
          <ExamOmrStrip questions={omrQuestions} runs={omrRuns} currentIndex={2} />
          <ExamOmrStrip
            questions={omrQuestions}
            runs={omrRuns}
            currentIndex={2}
            compact
            className="max-w-[240px]"
          />
        </div>
      </div>
      <QuizScoreChipSample />
    </div>
  )
}

function QuizResultSamples() {
  const total = KS_REPORT_QUIZ.questions.length
  const passSample = KS_QUIZ_BAND_SAMPLES[2] ?? KS_QUIZ_BAND_SAMPLES[0]
  const failSample = KS_QUIZ_BAND_SAMPLES[0] ?? KS_QUIZ_BAND_SAMPLES[2]
  if (!passSample || !failSample) return null
  const passResults = buildKsReportResults(passSample)
  const failResults = buildKsReportResults(failSample)
  const passScore = passResults.reduce((sum, result) => sum + result.run.awarded, 0)
  const failScore = failResults.reduce((sum, result) => sum + result.run.awarded, 0)
  const passPercent = Math.round((passScore / total) * 100)
  const failPercent = Math.round((failScore / total) * 100)
  const passMissed = Array.from(
    new Set(passResults.filter((result) => result.missed).map((result) => result.question.concept)),
  )
  const failMissed = Array.from(
    new Set(failResults.filter((result) => result.missed).map((result) => result.question.concept)),
  )
  const longMissed = [
    'Calvin cycle ka poora dark reaction',
    'Stomata aur gas exchange',
    'Chlorophyll ka absorption spectrum',
    'Limiting factors',
  ]
  const longQuiz: Quiz = {
    ...KS_REPORT_QUIZ,
    id: 'ks-result-long',
    title: 'Photosynthesis, light reaction aur Calvin cycle ka poora scene',
  }
  const noop = () => toast(copy.kitchen.quizSampleToast)

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizResultPassedLabel}
        </span>
        <QuizResultScreen
          quiz={{ ...KS_REPORT_QUIZ, id: 'ks-result-passed' }}
          score={passScore}
          total={total}
          percent={passPercent}
          results={passResults}
          missedConcepts={passMissed}
          passed
          candidateName={SAMPLE_NAME}
          onViewReport={noop}
          onAnotherRound={noop}
          onReExplain={noop}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizResultFailedLabel}
        </span>
        <QuizResultScreen
          quiz={{ ...KS_REPORT_QUIZ, id: 'ks-result-failed' }}
          score={failScore}
          total={total}
          percent={failPercent}
          results={failResults}
          missedConcepts={failMissed}
          passed={false}
          candidateName={SAMPLE_NAME}
          onViewReport={noop}
          onAnotherRound={noop}
          onReExplain={noop}
        />
      </div>
      <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.quizResultLongLabel}
        </span>
        <QuizResultScreen
          quiz={longQuiz}
          score={0}
          total={total}
          percent={0}
          results={failResults}
          missedConcepts={longMissed}
          passed={false}
          candidateName="Aarav Sharma Long Nickname Wala"
          onViewReport={noop}
          onAnotherRound={noop}
          onReExplain={noop}
        />
      </div>
    </div>
  )
}

function QuizReportSamples() {
  const total = KS_REPORT_QUIZ.questions.length
  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      {KS_QUIZ_BAND_SAMPLES.map((sample) => {
        const results = buildKsReportResults(sample)
        const score = results.reduce((sum, result) => sum + result.run.awarded, 0)
        const percent = total > 0 ? Math.round((score / total) * 100) : 0
        const missedConcepts = Array.from(
          new Set(results.filter((result) => result.missed).map((result) => result.question.concept)),
        )
        return (
          <div key={sample.key} className="flex min-w-0 flex-col gap-2">
            <span className="font-hand text-xs font-bold text-muted-foreground">
              {sample.label}
            </span>
            <QuizReportCard
              quiz={{ ...KS_REPORT_QUIZ, id: `ks-report-${sample.key}` }}
              score={score}
              total={total}
              percent={percent}
              results={results}
              missedConcepts={missedConcepts}
              candidateName={SAMPLE_NAME}
              onReExplain={() => toast(copy.kitchen.quizSampleToast)}
              onAnotherRound={() => toast(copy.kitchen.quizSampleToast)}
            />
          </div>
        )
      })}
    </div>
  )
}

function QuizBuddyPatrolSamples() {
  const { reduced } = useMotionPrefs()
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyLauncherLabel}
          </span>
          <div className="exam-hall-bg flex min-h-[180px] w-full min-w-0 flex-col justify-end rounded-xl border border-border p-3">
            <div className="flex justify-end">
              <BuddyLauncherPill
                safeCount={3}
                onClick={() => toast(copy.kitchen.quizSampleToast)}
              />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyLiveLabel}
          </span>
          <div className="exam-hall-bg relative h-[420px] w-full min-w-0 overflow-hidden rounded-xl border border-border">
            <CheaterBuddy question={KS_QUIZ_QUESTION} paused />
          </div>
          <p className="font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
            {copy.kitchen.quizBuddyLiveHint}
          </p>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyWarningLabel}
          </span>
          <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-3 rounded-xl border border-border bg-popover p-3">
            <PatrolWarningNote warningMs={4000} />
            <BuddyWarningCard
              warningMs={4000}
              onHide={() => toast(copy.kitchen.quizSampleToast)}
              className="sm:w-full"
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyWatchingLabel}
          </span>
          <div className="exam-hall-bg relative h-[280px] w-full min-w-0 overflow-hidden rounded-xl border border-border">
            <div
              aria-hidden="true"
              className="invigilator-vignette invigilator-vignette-strong absolute inset-0"
            />
            <div aria-hidden="true" className="invigilator-scan" />
            <div className="absolute inset-x-0 top-0 flex flex-col items-center">
              <div className="invigilator-peek">
                <PatrolTeacherPeek caught={false} />
              </div>
              <PatrolRibbon caught={false} />
            </div>
          </div>
        </div>
      </div>

      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyCaughtLabel}
          </span>
          <div className="exam-hall-bg relative flex h-[220px] w-full min-w-0 items-center justify-center overflow-hidden rounded-xl border border-border">
            <div
              aria-hidden="true"
              className="invigilator-vignette invigilator-vignette-strong invigilator-vignette-caught absolute inset-0"
            />
            <div className="relative">
              <PatrolStamp reduced={reduced} />
            </div>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.quizBuddyConfiscatedLabel}
          </span>
          <div className="exam-hall-bg flex min-h-[200px] w-full min-w-0 flex-col justify-end rounded-xl border border-border p-3">
            <BuddyConfiscatedSlip secondsLeft={8} totalSeconds={10} />
          </div>
        </div>
      </div>
    </div>
  )
}

const KS_PROGRESS_CONCEPTS: readonly ConceptRecord[] = [
  {
    id: 'ks-photosynthesis',
    name: 'Photosynthesis',
    subject: 'Biology',
    score: 0,
    status: 'shaky',
    updatedAt: 1,
  },
  {
    id: 'ks-calvin-cycle',
    name: 'Calvin cycle',
    subject: 'Biology',
    score: 1,
    status: 'learning',
    updatedAt: 1,
  },
  {
    id: 'ks-newton-laws',
    name: 'Newton laws',
    subject: 'Physics',
    score: 4,
    status: 'solid',
    updatedAt: 1,
  },
  {
    id: 'ks-long-hinglish-concept',
    name: 'Newton ke teen laws aur unke real life examples',
    subject: 'Physics',
    score: 1,
    status: 'learning',
    updatedAt: 1,
  },
]

const KS_QUIZ_HISTORY_TIME = 1_765_000_000_000
const KS_QUIZ_HISTORY_NOW = Date.now()
const EMPTY_PROGRESS_CONCEPTS: readonly ConceptRecord[] = []

function ProgressSamples() {
  const [points, setPoints] = useState(320)
  const [streak, setStreak] = useState(5)
  const [goalPoints, setGoalPoints] = useState(30)
  const [rankIndex, setRankIndex] = useState<number | null>(null)
  const [selectedConcept, setSelectedConcept] = useState<ConceptRecord | null>(null)
  const [masteryConcepts, setMasteryConcepts] = useState<ConceptRecord[]>(() =>
    KS_PROGRESS_CONCEPTS.map((concept) => ({ ...concept })),
  )
  const previewRank = rankIndex === null ? null : (RANKS[rankIndex] ?? null)
  const today = localDay()
  const heroExamDate = dateKeyFromNow(18)

  const cycleMasteryStatus = () => {
    setMasteryConcepts((current) =>
      current.map((concept, index) => {
        if (index !== 0) return concept
        const status: ConceptRecord['status'] =
          concept.status === 'shaky'
            ? 'learning'
            : concept.status === 'learning'
              ? 'solid'
              : 'shaky'
        const score = status === 'shaky' ? 0 : status === 'learning' ? 1 : 4
        return { ...concept, status, score, updatedAt: concept.updatedAt + 1 }
      }),
    )
  }

  const resetMasteryConcepts = () => {
    setMasteryConcepts(KS_PROGRESS_CONCEPTS.map((concept) => ({ ...concept })))
  }

  const days = useMemo<DayStatus[]>(() => {
    const keys: string[] = []
    let cursor = today
    for (let index = 0; index < 7; index += 1) {
      keys.unshift(cursor)
      cursor = previousDay(cursor)
    }
    return keys.map((day, index) => ({
      day,
      qualified: index !== 3 && index !== 5,
      isToday: index === 6,
    }))
  }, [today])

  const sampleQuizzes = useMemo<QuizRecord[]>(() => {
    const now = KS_QUIZ_HISTORY_NOW
    return [
      {
        id: 'ks-history-quiz-today',
        threadId: 'ks-thread',
        quiz: {
          ...KS_REPORT_QUIZ,
          id: 'ks-report-quiz-today',
          title: 'Light reaction ka rapid fire',
        },
        answers: {},
        score: 5,
        createdAt: now - 60_000,
      },
      {
        id: 'ks-history-quiz',
        threadId: 'ks-thread',
        quiz: KS_REPORT_QUIZ,
        answers: {},
        score: 4,
        createdAt: KS_QUIZ_HISTORY_TIME,
      },
      {
        id: 'ks-history-quiz-average',
        threadId: 'ks-thread',
        quiz: {
          ...KS_REPORT_QUIZ,
          id: 'ks-report-quiz-average',
          title: 'Calvin cycle quick check',
        },
        answers: {},
        score: 2.5,
        createdAt: now - 2 * 24 * 60 * 60 * 1000,
      },
      {
        id: 'ks-history-quiz-long',
        threadId: 'ks-thread',
        quiz: {
          ...KS_REPORT_QUIZ,
          id: 'ks-report-quiz-long',
          title: 'Photosynthesis, Calvin cycle aur light reaction ka poora revision quiz',
        },
        answers: {},
        score: 1,
        createdAt: now - 24 * 60 * 60 * 1000,
      },
    ]
  }, [])
  const sampleLongQuiz = sampleQuizzes[3]

  const sampleMissions = useMemo<DailyMissionState>(
    () => ({
      day: today,
      missions: [
        { id: 'ask', event: 'learn-turn', target: 1, count: 1, done: true },
        { id: 'got-it', event: 'got-it', target: 1, count: 0, done: false },
        { id: 'quiz', event: 'quiz-answer', target: 1, count: 0, done: false },
      ],
      completed: 1,
      total: 3,
      allDone: false,
      bonusClaimed: false,
    }),
    [today],
  )

  const newLearnerMissions = useMemo<DailyMissionState>(
    () => ({
      day: today,
      missions: [
        { id: 'ask', event: 'learn-turn', target: 1, count: 0, done: false },
        { id: 'got-it', event: 'got-it', target: 1, count: 0, done: false },
        { id: 'quiz', event: 'quiz-answer', target: 1, count: 0, done: false },
      ],
      completed: 0,
      total: 3,
      allDone: false,
      bonusClaimed: false,
    }),
    [today],
  )

  const allDoneMissions = useMemo<DailyMissionState>(
    () => ({
      day: today,
      missions: [
        { id: 'ask', event: 'learn-turn', target: 1, count: 1, done: true },
        { id: 'got-it', event: 'got-it', target: 1, count: 1, done: true },
        { id: 'quiz', event: 'quiz-answer', target: 1, count: 1, done: true },
      ],
      completed: 3,
      total: 3,
      allDone: true,
      bonusClaimed: true,
    }),
    [today],
  )

  const [liveMissions, setLiveMissions] = useState<DailyMissionState>(() => ({
    day: today,
    missions: [
      { id: 'ask', event: 'learn-turn', target: 1, count: 1, done: true },
      { id: 'got-it', event: 'got-it', target: 1, count: 0, done: false },
      { id: 'quiz', event: 'quiz-answer', target: 1, count: 0, done: false },
    ],
    completed: 1,
    total: 3,
    allDone: false,
    bonusClaimed: false,
  }))

  const streakStateDays = useMemo<DayStatus[]>(() => {
    const past: string[] = []
    let cursor = previousDay(today)
    for (let index = 0; index < 5; index += 1) {
      past.unshift(cursor)
      cursor = previousDay(cursor)
    }
    return [
      ...past.map((day, index) => ({ day, qualified: index !== 2, isToday: false })),
      { day: today, qualified: false, isToday: true },
      { day: localDay(Date.now() + 24 * 60 * 60 * 1000), qualified: false, isToday: false },
    ]
  }, [today])

  const completeNextMission = () => {
    setLiveMissions((current) => {
      const firstPending = current.missions.findIndex((mission) => !mission.done)
      if (firstPending === -1) return current
      const nextMissions = current.missions.map((mission, index) =>
        index === firstPending
          ? { ...mission, count: mission.target, done: true }
          : mission,
      )
      const completed = nextMissions.filter((mission) => mission.done).length
      const allDone = completed === nextMissions.length
      return {
        ...current,
        missions: nextMissions,
        completed,
        allDone,
        bonusClaimed: allDone ? true : current.bonusClaimed,
      }
    })
  }

  const resetLiveMissions = () => {
    setLiveMissions({
      day: today,
      missions: [
        { id: 'ask', event: 'learn-turn', target: 1, count: 1, done: true },
        { id: 'got-it', event: 'got-it', target: 1, count: 0, done: false },
        { id: 'quiz', event: 'quiz-answer', target: 1, count: 0, done: false },
      ],
      completed: 1,
      total: 3,
      allDone: false,
      bonusClaimed: false,
    })
  }

  const subLabelClass = 'min-w-0 font-hand text-xs font-bold text-muted-foreground'

  return (
    <div data-slot="progress-samples" className="flex min-w-0 flex-col gap-6">
      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressHeroLabel}
        </h3>
        <ProgressHero
          name={SAMPLE_NAME}
          examDate={heroExamDate}
          examGoal="JEE Advanced 2027, IIT Bombay CSE"
        />
      </div>

      <div data-slot="progress-poster-sample" className="flex min-w-0 flex-col gap-2">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressPosterLabel}
        </h3>
        <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.kitchen.progressPosterHint}
        </p>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <ProgressPosterButton payload={KS_PROGRESS_PAYLOAD} />
          <ProgressPosterButton
            payload={KS_PROGRESS_LONG_PAYLOAD}
            label={copy.kitchen.progressPosterLong}
            ariaLabel={`${copy.kitchen.progressPosterLong}, ${copy.progress.posterActionAria}`}
          />
          <ProgressPosterButton
            payload={KS_PROGRESS_EMPTY_PAYLOAD}
            label={copy.kitchen.progressPosterEmpty}
            ariaLabel={`${copy.kitchen.progressPosterEmpty}, ${copy.progress.posterActionAria}`}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressChipLabel}
        </h3>
        <div className="flex min-w-0 flex-wrap items-end gap-4">
          <div className="w-56 max-w-full min-w-0 rounded-lg border border-sidebar-border bg-sidebar p-2">
            <PointsChip preview={{ streak, totalPoints: points }} />
          </div>
          <div className="w-16 min-w-0 rounded-lg border border-sidebar-border bg-sidebar p-1">
            <PointsChip collapsed preview={{ streak, totalPoints: points }} />
          </div>
          <div className="flex min-w-0 items-center rounded-lg border border-sidebar-border bg-sidebar p-1.5">
            <PointsChip compact preview={{ streak, totalPoints: points }} />
          </div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setPoints((value) => value + 10)}
          >
            {copy.kitchen.progressChipBump}
          </Button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressRankLabel}
        </h3>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {RANKS.map((rank, index) => (
            <Button
              key={rank.id}
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setRankIndex(index)}
            >
              {rank.label}
            </Button>
          ))}
        </div>
        <div className="flex min-w-0 flex-wrap items-end gap-3">
          {RANKS.map((rank) => (
            <img
              key={rank.id}
              src={`/assets/ranks/${rank.id}.svg`}
              alt={rank.label}
              className="size-16 max-w-full object-contain"
            />
          ))}
        </div>
        <RankBanner rank={previewRank} onDismiss={() => setRankIndex(null)} />
        {previewRank ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-fit"
            onClick={() => setRankIndex(null)}
          >
            {copy.progress.rankUpDismissHint}
          </Button>
        ) : null}
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressLadderLabel}
        </h3>
        <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
          {copy.kitchen.progressLadderHint}
        </p>
        <div className="flex min-w-0 flex-wrap gap-2">
          {RANKS.map((rank) => (
            <Button
              key={rank.id}
              type="button"
              variant="outline"
              className="min-h-11"
              onClick={() => setPoints(rank.min)}
            >
              {rank.label}
            </Button>
          ))}
        </div>
        <RankLadder totalPoints={points} />
        <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-3">
          <RankLadder totalPoints={points} />
        </div>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <RankCard totalPoints={points} />
          <RankCard totalPoints={3400} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressOverviewLabel}
        </h3>
        <TodayCluster
          missions={sampleMissions}
          streak={streak}
          days={days}
          todayPoints={goalPoints}
          dailyGoal={50}
          totalPoints={points}
        />
        <span className={subLabelClass}>{copy.kitchen.progressGoalLiveLabel}</span>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setStreak((value) => value + 1)}
          >
            {copy.kitchen.progressStreakBump}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setGoalPoints((value) => Math.min(100, value + 10))}
          >
            {copy.kitchen.progressGoalBump}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={() => setGoalPoints(30)}
          >
            {copy.kitchen.progressGoalReset}
          </Button>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressMissionLiveLabel}
        </h3>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-3">
            <DailyMissionsCard state={liveMissions} />
            <div className="flex min-w-0 flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={completeNextMission}
                disabled={liveMissions.allDone}
              >
                {copy.kitchen.progressMissionNext}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={resetLiveMissions}
              >
                {copy.kitchen.progressMissionReset}
              </Button>
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className={subLabelClass}>{copy.kitchen.progressMissionHistoricalLabel}</span>
            <DailyMissionsCard state={allDoneMissions} />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressStreakLiveLabel}
        </h3>
        <div className="grid min-w-0 gap-4 sm:grid-cols-2">
          <StreakCard streak={2} days={streakStateDays} />
          <div className="flex min-w-0 flex-col gap-2">
            <span className={subLabelClass}>{copy.kitchen.progressGoalLongLabel}</span>
            <DailyGoalCard points={100} goal={100} className="max-w-md" />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressStatesLabel}
        </h3>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-2">
            <span className={subLabelClass}>{copy.kitchen.progressBrokenStreakLabel}</span>
            <StreakBrokenNotice />
          </div>
          <div className="flex min-w-0 flex-col gap-2">
            <span className={subLabelClass}>{copy.kitchen.progressOffLabel}</span>
            <ProgressGamificationOff />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className={subLabelClass}>{copy.kitchen.progressNewLearnerLabel}</span>
          <ProgressNewLearner state={newLearnerMissions} />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className={subLabelClass}>{copy.kitchen.progressSkeletonLabel}</span>
          <ProgressSkeleton />
        </div>
      </div>

      <div data-slot="mastery-preview" className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressMasteryLabel}
        </h3>
        <div className="flex min-w-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={cycleMasteryStatus}
          >
            {copy.kitchen.progressMasteryCycle}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={resetMasteryConcepts}
          >
            {copy.kitchen.progressMasteryReset}
          </Button>
        </div>
        <MasteryMap concepts={masteryConcepts} onSelect={setSelectedConcept} />
        {selectedConcept ? (
          <p className="min-w-0 font-hand text-xs text-muted-foreground wrap-break-word">
            {selectedConcept.name}, {copy.progress.reviseAction} / {copy.progress.quizAction}
          </p>
        ) : null}
        <div className="flex min-w-0 flex-col gap-2">
          <span className={subLabelClass}>{copy.kitchen.progressMasteryEmptyLabel}</span>
          <MasteryMap concepts={EMPTY_PROGRESS_CONCEPTS} onSelect={setSelectedConcept} />
        </div>
      </div>

      <div data-slot="quiz-history-preview" className="flex min-w-0 flex-col gap-3">
        <h3 className="font-hand text-sm font-bold text-muted-foreground">
          {copy.kitchen.progressHistoryLabel}
        </h3>
        <ItemGroup className="gap-2.5">
          {sampleQuizzes.map((record) => (
            <QuizHistoryItem key={record.id} record={record} />
          ))}
        </ItemGroup>
        {sampleLongQuiz ? (
          <div className="flex min-w-0 flex-col gap-2">
            <span className={subLabelClass}>{copy.kitchen.progressHistoryLongLabel}</span>
            <div className="w-[320px] max-w-full min-w-0 rounded-xl border border-border bg-background p-1">
              <ItemGroup className="gap-2.5">
                <QuizHistoryItem record={sampleLongQuiz} />
              </ItemGroup>
            </div>
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col gap-2">
          <span className={subLabelClass}>{copy.kitchen.progressHistoryEmptyLabel}</span>
          <QuizHistoryEmpty />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className={subLabelClass}>{copy.kitchen.progressHistorySkeletonLabel}</span>
          <QuizHistorySkeleton rows={2} />
        </div>
      </div>
    </div>
  )
}

function AuthStatesSample() {
  const handlers = {
    google: async () => undefined,
    email: async () => undefined,
    signup: async () => undefined,
  }

  return (
    <div data-slot="auth-states-sample" className="flex min-w-0 flex-col gap-6">
      <div className="grid min-w-0 gap-6 lg:grid-cols-3">
        <div className="mx-auto w-full min-w-0 max-w-md rounded-[1.75rem] border border-border bg-background px-4 py-8">
          <LoginCard handlers={handlers} />
        </div>
        <div className="mx-auto w-full min-w-0 max-w-md rounded-[1.75rem] border border-border bg-background px-4 py-8">
          <LoginCard handlers={handlers} error />
        </div>
        <div className="mx-auto w-full min-w-0 max-w-md rounded-[1.75rem] border border-border bg-background px-4 py-8">
          <LoginCard handlers={handlers} initialPending="email" />
        </div>
      </div>
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="h-[460px] overflow-hidden rounded-xl border border-border [&_[data-slot=auth-loading]]:min-h-full">
          <AuthLoading />
        </div>
        <div className="h-[460px] overflow-hidden rounded-xl border border-border [&_[data-slot=auth-config-missing]]:min-h-full">
          <AuthConfigMissing />
        </div>
      </div>
    </div>
  )
}

const THEME_DOODLE_SCENES = ['login', 'loading', 'empty', 'notFound'] as const

function ThemeDoodlesSample() {
  return (
    <div data-slot="theme-doodles-sample" className="@container flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
        {THEME_DOODLE_SCENES.map((scene) => (
          <div
            key={scene}
            data-slot="theme-doodles-preview"
            data-scene={scene}
            className="relative h-40 min-w-0 overflow-hidden rounded-xl border border-border bg-background"
          >
            <ThemeDoodles scene={scene} className="absolute inset-0 opacity-70" />
            <span className="absolute bottom-2 left-3 font-hand text-xs font-bold text-muted-foreground">
              scene="{scene}"
            </span>
          </div>
        ))}
      </div>
      <div className="grid min-w-0 gap-4 @4xl:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            404 scene: live NiNi (peek), notFound motifs, Ghar chal + Chat kholo
          </span>
          <div
            data-slot="not-found-preview"
            className="h-[640px] min-w-0 overflow-hidden rounded-xl border border-border bg-background"
          >
            <SidebarProvider defaultOpen={false} className="h-full min-h-0 min-w-0 flex-col">
              <NotFoundScene
                back={
                  <SidebarTrigger
                    aria-label={copy.sidebar.toggle}
                    className="size-11 shrink-0"
                  />
                }
                className="h-full"
              />
            </SidebarProvider>
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            EmptyState with the optional empty doodle layer
          </span>
          <EmptyState
            mood="curious"
            doodles
            title={copy.empty.library}
            description={copy.library.emptyDescription}
            actions={<Button className="min-h-11 px-4">{copy.library.upload}</Button>}
          />
        </div>
      </div>
    </div>
  )
}


function FlashcardsSinkSample() {
  const [open, setOpen] = useState(false)
  const t = copy.studio.flashcards
  const tv = copy.studio.flashcardViewer
  const noop = () => undefined
  const sampleCard = KS_FLASHCARD.cards[0]
  const longCard = KS_FLASHCARD_LONG.cards[0]
  const againSummary = tv.completeBody
    .replace('{known}', String(KS_FLASHCARD.cards.length - 1))
    .replace('{again}', '1')
  const allKnownSummary = tv.completeAllKnown.replace(
    '{known}',
    String(KS_FLASHCARD.cards.length),
  )
  return (
    <div data-slot="flashcards-sink-sample" className="flex min-w-0 flex-col gap-4">
      <div className="flex w-full max-w-sm min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="min-w-0 truncate font-display text-base text-foreground">
            {KS_FLASHCARD.title}
          </span>
          <Badge variant="secondary" className="shrink-0 font-hand">
            {t.cardsBadge.replace('{n}', String(KS_FLASHCARD.cards.length))}
          </Badge>
        </div>
        <FlashcardPreview cards={KS_FLASHCARD.cards} />
        <FlashcardToneStrip />
      </div>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 w-fit gap-1.5"
        onClick={() => setOpen(true)}
      >
        {tv.viewerAria} khol
      </Button>

      <div data-slot="flashcards-sink-faces" className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Flip card faces: washi tape, tone spine and paper sheen; readable back with
          Markdown answer and hint; 320 px long Hinglish front
        </span>
        <div className="grid min-w-0 gap-3 md:grid-cols-2">
          <div className="h-80 min-w-0">
            <FlashcardCardPreview
              card={sampleCard}
              face="front"
              toneIndex={0}
              current={1}
              total={KS_FLASHCARD.cards.length}
            />
          </div>
          <div className="h-80 min-w-0">
            <FlashcardCardPreview
              card={sampleCard}
              face="back"
              toneIndex={0}
              current={1}
              total={KS_FLASHCARD.cards.length}
            />
          </div>
        </div>
        <div className="h-96 w-full max-w-[320px] min-w-0">
          <FlashcardCardPreview
            card={longCard}
            face="front"
            toneIndex={1}
            current={1}
            total={KS_FLASHCARD_LONG.cards.length}
          />
        </div>
      </div>

      <div data-slot="flashcards-sink-legend" className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Progress legend visible on touch and the desktop keyboard hint line
        </span>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3">
          <FlashcardProgressLegend />
          <p className="font-hand text-xs text-muted-foreground">{tv.studyHint}</p>
        </div>
      </div>

      <div data-slot="flashcards-sink-complete" className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Completion card: celebrating NiNi, clear summary, known/again stats, re-queue
          when again cards exist, restart, close; all-known variant and 320 px stress
        </span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <div className="flex min-w-0 items-start justify-center rounded-xl border border-border bg-muted/30 p-4">
            <FlashcardCompleteCard
              knownCount={KS_FLASHCARD.cards.length - 1}
              againCount={1}
              summary={againSummary}
              onRequeue={noop}
              onRestart={noop}
              onClose={noop}
            />
          </div>
          <div className="flex min-w-0 items-start justify-center rounded-xl border border-border bg-muted/30 p-4">
            <FlashcardCompleteCard
              knownCount={KS_FLASHCARD.cards.length}
              againCount={0}
              summary={allKnownSummary}
              onRequeue={noop}
              onRestart={noop}
              onClose={noop}
            />
          </div>
        </div>
        <div className="w-full max-w-[320px] min-w-0 rounded-xl border border-border bg-muted/30 p-3">
          <FlashcardCompleteCard
            knownCount={KS_FLASHCARD.cards.length - 1}
            againCount={1}
            summary={againSummary}
            onRequeue={noop}
            onRestart={noop}
            onClose={noop}
          />
        </div>
      </div>

      {open ? <FlashcardViewer deck={KS_FLASHCARD} onOpenChange={setOpen} /> : null}
    </div>
  )
}

const STUDIO_WORKSHOP_KINDS: readonly StudioKind[] = [
  'game',
  'cheatsheet',
  'visual',
  'flashcard',
]

const STUDIO_VIEWER_PREVIEW_TITLE =
  'Newton ke teen laws pe cricket wala mini game, poora concept ek hi page pe'
const STUDIO_VIEWER_PREVIEW_TOPIC =
  'Class 10 Physics · Mechanics · Force aur motion ka full revision'
const STUDIO_VIEWER_PREVIEW_ERRORS = [
  "TypeError: Cannot read properties of undefined (reading 'start') (line 42)",
  'ReferenceError: scoreBoard is not defined (line 88)',
  'Layout audit: option card clipped by an overflow hidden ancestor',
  'Layout audit: fixed 16:9 artboard wider than the phone viewport, content clipped at 390 px',
]

function StudioViewerHeaderPreview({
  fullscreen = { active: false, pseudo: false },
}: {
  fullscreen?: { active: boolean; pseudo: boolean }
}) {
  const viewer = copy.studio.viewer
  const game = copy.studio.gamePlayer
  const common = copy.studio.common
  return (
    <StudioViewerHeader
      kind="game"
      kicker={viewer.kickers.game}
      title={STUDIO_VIEWER_PREVIEW_TITLE}
      topic={STUDIO_VIEWER_PREVIEW_TOPIC}
      titleNode={
        <p title={STUDIO_VIEWER_PREVIEW_TITLE} className={studioViewerTitleClass}>
          {STUDIO_VIEWER_PREVIEW_TITLE}
        </p>
      }
      leading={
        <span
          aria-hidden="true"
          className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border text-muted-foreground"
        >
          <XIcon className="size-4" />
        </span>
      }
      actions={
        <>
          <div
            role="group"
            aria-label={common.kindActionsAria.replace('{kind}', viewer.kickers.game)}
            className="flex min-w-0 flex-wrap items-center gap-1"
          >
            <StudioViewerActionButton
              label={game.howToPlay}
              tooltip={game.howToPlay}
            >
              <CircleHelpIcon data-icon="inline-start" aria-hidden="true" />
            </StudioViewerActionButton>
            <StudioViewerActionButton
              label={game.export}
              ariaLabel={game.exportAria}
              tooltip={game.exportAria}
            >
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            </StudioViewerActionButton>
            <StudioViewerActionButton
              label={game.requestChanges}
              tooltip={copy.studio.games.requestChanges}
            >
              <WandSparklesIcon data-icon="inline-start" aria-hidden="true" />
            </StudioViewerActionButton>
          </div>
          <StudioViewerActions
            kind="game"
            recordId="kitchen-sink-game"
            recordTitle={STUDIO_VIEWER_PREVIEW_TITLE}
            fullscreen={{ ...fullscreen, toggle: () => undefined }}
          />
        </>
      }
    />
  )
}

function StudioViewerSamples() {
  const viewer = copy.studio.viewer
  const repair = copy.studio.repair
  const loadingKinds: readonly StudioKind[] = STUDIO_WORKSHOP_KINDS
  return (
    <div data-slot="studio-viewer-samples" className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Viewer header preview: kind tile, kicker, title + topic, grouped 44 px actions
          with tooltips (long Hinglish title, full width and 320 px)
        </span>
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <StudioViewerHeaderPreview />
        </div>
        <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-border bg-background">
          <StudioViewerHeaderPreview />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Pseudo-fullscreen exit state: the visible Fullscreen band label stays on narrow
          headers so the exit is clear on phones (320 px)
        </span>
        <div className="w-full max-w-[320px] overflow-hidden rounded-xl border border-border bg-background">
          <StudioViewerHeaderPreview fullscreen={{ active: true, pseudo: true }} />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Frame loading skeletons: paper sheet shaped like {viewer.kickers.game},{' '}
          {viewer.kickers.cheatsheet}, {viewer.kickers.visual} and{' '}
          {viewer.kickers.flashcard}, static under reduced motion
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {loadingKinds.map((kind) => (
            <div key={kind} className="flex min-w-0 flex-col gap-1.5">
              <span className="font-hand text-[0.68rem] text-muted-foreground">
                {viewer.kickers[kind]}
              </span>
              <div className="h-96 min-w-0 overflow-hidden rounded-xl border border-border bg-paper">
                <ArtifactFrameSkeleton kind={kind} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Repair workshop notes and frame load error: repairing progress, failed card with
          Browser errors collapsible, 320 px long error
        </span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 p-4">
            <span className="font-hand text-[0.68rem] text-muted-foreground">
              Repairing · progress 46%
            </span>
            <ArtifactRepairProgressNote progress={46} />
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 p-4">
            <span className="font-hand text-[0.68rem] text-muted-foreground">
              Repair failed · Browser errors collapsible
            </span>
            <ArtifactRepairFailedNote
              message={repair.failedBody}
              errors={STUDIO_VIEWER_PREVIEW_ERRORS}
              onRetry={() => undefined}
            />
          </div>
          <div className="flex min-w-0 flex-col items-center justify-center gap-2 rounded-xl border border-border bg-muted/30 p-4">
            <span className="font-hand text-[0.68rem] text-muted-foreground">
              Frame load error · 320 px long timeout
            </span>
            <ArtifactFrameErrorNote
              message={copy.studio.artifactFrame.frameTimeout}
              onRetry={() => undefined}
            />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-[0.68rem] text-muted-foreground">
            Repair failed · 320 px frame with long Hinglish error
          </span>
          <div className="w-full max-w-[320px] rounded-xl border border-border bg-muted/30 p-3">
            <ArtifactRepairFailedNote
              message={copy.errors.timeout}
              errors={STUDIO_VIEWER_PREVIEW_ERRORS}
              onRetry={() => undefined}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

function StudioFolderSamples() {
  const [mode, setMode] = useState<'create' | 'edit' | 'sub' | null>(null)
  const folderDialog = copy.studio.folderDialog
  return (
    <div data-slot="studio-folder-samples" className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setMode('create')}
        >
          {folderDialog.createTitle} kholo
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setMode('edit')}
        >
          {folderDialog.editTitle} kholo
        </Button>
        <Button
          type="button"
          variant="outline"
          className="min-h-11"
          onClick={() => setMode('sub')}
        >
          {folderDialog.createSubTitle} kholo
        </Button>
      </div>
      <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
        Paper folder form with a live preview strip, inline validation and 44 px icon and colour
        pickers. Phones get the bottom Drawer, tablet and desktop the centred Dialog. Saving uses
        the same folder repo as the studio explorer.
      </p>
      <StudioFolderDialog
        open={mode !== null}
        kind="game"
        folder={mode === 'edit' ? KS_STUDIO_FOLDER : null}
        parentId={mode === 'sub' ? KS_STUDIO_FOLDER.id : null}
        parentName={mode === 'sub' ? KS_STUDIO_FOLDER.name : null}
        onOpenChange={(open) => {
          if (!open) setMode(null)
        }}
      />
    </div>
  )
}

function StudioWorkshopSamples() {
  const [kind, setKind] = useState<StudioKind>('game')
  const [open, setOpen] = useState(false)
  const create = copy.studio.create
  const kindLabels: Record<StudioKind, string> = {
    game: create.gameTitle,
    cheatsheet: create.cheatSheetTitle,
    visual: create.visualTitle,
    flashcard: create.flashcardTitle,
  }
  return (
    <div data-slot="studio-workshop-sample" className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Live create dialog · phone full-height Drawer, desktop Dialog
        </span>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {STUDIO_WORKSHOP_KINDS.map((item) => (
            <Button
              key={item}
              type="button"
              variant={kind === item ? 'tab' : 'outline'}
              className="min-h-11"
              aria-pressed={kind === item}
              onClick={() => setKind(item)}
            >
              {kindLabels[item]}
            </Button>
          ))}
          <Button type="button" className="min-h-11" onClick={() => setOpen(true)}>
            {create.workshopEyebrow} kholo
          </Button>
        </div>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          Prompt page, {copy.studio.inspiration.label} chips fill only, stage checklist, cancel and
          failure retry card.
        </p>
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/50 p-4">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            game · building (streaming chars)
          </span>
          <StudioWorkshopProgress kind="game" stage="building" chars={8420} />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/50 p-4">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            cheatsheet · verifying
          </span>
          <StudioWorkshopProgress kind="cheatsheet" stage="verifying" />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/50 p-4">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            visual · fixing after verify
          </span>
          <StudioWorkshopProgress
            kind="visual"
            stage="fixing"
            chars={5210}
            fixingSeen
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card/50 p-4">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            flashcard · ready (ho gaya tick)
          </span>
          <StudioWorkshopProgress kind="flashcard" stage="ready" />
        </div>
      </div>

      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            failure · retry card with long Hinglish error
          </span>
          <StudioWorkshopFailureCard
            message={copy.errors.timeout}
            action={
              <Button type="button" variant="outline" className="min-h-11">
                <RefreshCwIcon aria-hidden="true" />
                {copy.studio.common.retry}
              </Button>
            }
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            inspiration examples (fill textarea only)
          </span>
          <ul className="flex min-w-0 flex-col gap-1.5">
            {copy.studio.inspiration.game.map((idea) => (
              <li
                key={idea}
                className="min-w-0 rounded-md border border-dashed border-rule/70 bg-paper px-3 py-2 font-hand text-sm leading-snug wrap-break-word"
              >
                {idea}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {open ? (
        <StudioCreateDialog open={open} kind={kind} onOpenChange={setOpen} />
      ) : null}
    </div>
  )
}

const STUDIO_COVER_PREVIEWS: readonly { label: string; source: StudioCoverSource }[] = [
  {
    label: 'game · neon arcade · aim & launch',
    source: {
      id: 'cover-game-1',
      kind: 'game',
      title: 'Cricket blaster',
      topic: 'Newton Laws',
      artStyle: 'neon arcade',
      mechanic: 'aim & launch',
    },
  },
  {
    label: 'game · paper maze · quiz chase',
    source: {
      id: 'cover-game-2',
      kind: 'game',
      title: 'Photosynthesis maze',
      topic: 'Biology',
      artStyle: 'paper maze',
      mechanic: 'quiz chase',
    },
  },
  {
    label: 'cheatsheet · clean chalk diagrams',
    source: {
      id: 'cover-cheat-1',
      kind: 'cheatsheet',
      title: 'Light reaction chit pack',
      topic: 'Photosynthesis',
      artStyle: 'clean chalk diagrams',
    },
  },
  {
    label: 'cheatsheet · highlighter scrapbook',
    source: {
      id: 'cover-cheat-2',
      kind: 'cheatsheet',
      title: 'Integration formulas',
      topic: 'Calculus',
      artStyle: 'highlighter scrapbook',
    },
  },
  {
    label: 'visual · nini neon poster',
    source: {
      id: 'cover-visual-1',
      kind: 'visual',
      title: 'Heart flow poster',
      topic: 'Circulatory System',
      artStyle: 'neon poster',
      theme: 'nini',
    },
  },
  {
    label: 'visual · professional blueprint',
    source: {
      id: 'cover-visual-2',
      kind: 'visual',
      title: 'Electrolysis chart',
      topic: 'Electrochemistry',
      artStyle: 'clean blueprint',
      theme: 'professional',
    },
  },
  {
    label: 'flashcard · biology tones',
    source: {
      id: 'cover-deck-1',
      kind: 'flashcard',
      title: 'Thermodynamics flip deck',
      topic: 'Thermodynamics',
      theme: 'hl-2',
    },
  },
  {
    label: 'flashcard · chemistry tones',
    source: {
      id: 'cover-deck-2',
      kind: 'flashcard',
      title: 'Mughal empire dates',
      topic: 'History',
      theme: 'sticky',
    },
  },
]

const STUDIO_EMPTY_PREVIEWS: readonly {
  kind: StudioKind
  title: string
  description: string
  hint: string
  cta: string
}[] = [
  {
    kind: 'game',
    title: copy.studio.games.emptyTitle,
    description: copy.studio.games.emptyDescription,
    hint: copy.studio.empty.hint.game,
    cta: copy.studio.games.emptyCta,
  },
  {
    kind: 'cheatsheet',
    title: copy.studio.cheatSheets.emptyTitle,
    description: copy.studio.cheatSheets.emptyDescription,
    hint: copy.studio.empty.hint.cheatsheet,
    cta: copy.studio.cheatSheets.emptyCta,
  },
  {
    kind: 'visual',
    title: copy.studio.visuals.emptyTitle,
    description: copy.studio.visuals.emptyDescription,
    hint: copy.studio.empty.hint.visual,
    cta: copy.studio.visuals.emptyCta,
  },
  {
    kind: 'flashcard',
    title: copy.studio.flashcards.emptyTitle,
    description: copy.studio.flashcards.emptyDescription,
    hint: copy.studio.empty.hint.flashcard,
    cta: copy.studio.flashcards.emptyCta,
  },
]

function StudioLibrarySamples() {
  const noop = () => undefined
  const [flashcardCreateOpen, setFlashcardCreateOpen] = useState(false)
  const emptyCast =
    BUILT_IN_PERSONAS.find((persona) => persona.id === 'sharma-ji-ka-beta') ??
    BUILT_IN_PERSONAS[0]
  return (
    <div data-slot="studio-library-samples" className="flex min-w-0 flex-col gap-5">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Deterministic covers: same kind, metadata and id always hash to the same token palette,
          pattern and motif (no images, no storage)
        </span>
        <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4">
          {STUDIO_COVER_PREVIEWS.map((sample) => (
            <div key={sample.source.id} className="flex min-w-0 flex-col gap-1.5">
              <StudioArtifactCover
                kind={sample.source.kind}
                seed={studioCoverSeed(sample.source)}
              />
              <span className="min-w-0 font-hand text-[0.68rem] leading-snug text-muted-foreground wrap-break-word">
                {sample.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Collectible project cards: kind chip, title, topic, folder chip, updated date, touch
          menu, equal heights, 44 px open target, fine-pointer hover lift only
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <GameCard
            game={KS_STUDIO_GAME}
            folder={KS_STUDIO_FOLDER}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <CheatSheetCard
            sheet={KS_STUDIO_CHEAT_HTML}
            folder={KS_STUDIO_FOLDER}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <VisualCard
            visual={KS_STUDIO_VISUAL_HTML}
            folder={null}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
            onRequestProfessional={noop}
          />
          <GameCard
            game={{ ...KS_STUDIO_GAME, id: 'ks-game-no-folder', folderId: null }}
            folder={null}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <CheatSheetCard
            sheet={KS_STUDIO_CHEAT}
            folder={null}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <VisualCard
            visual={KS_STUDIO_VISUAL}
            folder={KS_STUDIO_FOLDER}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
        </div>
        <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
          Legacy React visuals keep their poster thumbnail; HTML visuals and all other artifacts
          use the generated cover. Menus hold open, export/move and delete.
        </p>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          320 px long-copy stress: long title, topic, folder chip and metadata badges wrap
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="w-full max-w-[320px] min-w-0">
            <GameCard
              game={KS_STUDIO_GAME_LONG}
              folder={KS_STUDIO_FOLDER}
              onOpen={noop}
              onMove={noop}
              onDelete={noop}
            />
          </div>
          <div className="w-full max-w-[320px] min-w-0">
            <VisualCard
              visual={KS_STUDIO_VISUAL_LONG}
              folder={KS_STUDIO_FOLDER}
              onOpen={noop}
              onMove={noop}
              onDelete={noop}
              onRequestProfessional={noop}
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Flashcard deck cards: fanned preview with tone strip, legible first-question slip, card
          count badge, folder chip, updated date, touch menu, equal heights and 44 px open target
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <FlashcardDeckCard
            deck={KS_FLASHCARD}
            folder={KS_FLASHCARD_FOLDER}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <FlashcardDeckCard
            deck={{
              ...KS_FLASHCARD,
              id: 'ks-flashcard-no-folder',
              folderId: null,
              title: 'Mughal Empire: Dates Flip Deck',
              topic: 'History',
            }}
            folder={null}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
          <FlashcardDeckCard
            deck={KS_FLASHCARD_EMPTY}
            folder={null}
            onOpen={noop}
            onMove={noop}
            onDelete={noop}
          />
        </div>
        <span className="font-hand text-xs font-bold text-muted-foreground">
          320 px long-copy stress: flashcard title, topic, folder chip and first question wrap
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          <div className="w-full max-w-[320px] min-w-0">
            <FlashcardDeckCard
              deck={KS_FLASHCARD_LONG}
              folder={KS_FLASHCARD_FOLDER}
              onOpen={noop}
              onMove={noop}
              onDelete={noop}
            />
          </div>
          <div className="w-full max-w-[320px] min-w-0">
            <FlashcardDeckCard
              deck={{
                ...KS_FLASHCARD_LONG,
                id: 'ks-flashcard-long-no-folder',
                folderId: null,
              }}
              folder={null}
              onOpen={noop}
              onMove={noop}
              onDelete={noop}
            />
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Art shelf empty states for all four kinds: games, cheat sheets and visuals use blank
          covers; flashcards get fanned blank deck cards with live NiNi, plain hint and one create
          CTA (folder creation stays in the explorer toolbar)
        </span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          {STUDIO_EMPTY_PREVIEWS.map((item) => (
            <StudioShelfEmpty
              key={item.kind}
              kind={item.kind}
              title={item.title}
              description={item.description}
              hint={item.hint}
              cta={item.cta}
              onCreate={item.kind === 'flashcard' ? () => setFlashcardCreateOpen(true) : noop}
            />
          ))}
        </div>
        <span className="font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.studioEmptyCharacterLabel}
        </span>
        <div className="grid min-w-0 gap-4 lg:grid-cols-2">
          <StudioShelfEmpty
            kind="game"
            title={copy.studio.games.emptyTitle}
            description={copy.studio.games.emptyDescription}
            hint={copy.studio.empty.hint.game}
            cta={copy.studio.games.emptyCta}
            onCreate={noop}
            persona={emptyCast}
          />
        </div>
      </div>

      <div className="flex min-w-0 flex-col gap-2">
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Card-shaped loading skeletons matching the cover, chip row, title lines and 44 px action
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StudioCardSkeleton />
          <StudioCardSkeleton />
          <StudioCardSkeleton />
        </div>
        <span className="font-hand text-xs font-bold text-muted-foreground">
          Flashcard deck skeleton mirrors the fanned preview, tone strip, first-question slip,
          chip row and 44 px open action
        </span>
        <div className="grid min-w-0 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <StudioCardSkeleton kind="flashcard" />
          <StudioCardSkeleton kind="flashcard" />
          <StudioCardSkeleton kind="flashcard" />
        </div>
      </div>
      <StudioCreateDialog
        open={flashcardCreateOpen}
        kind="flashcard"
        onOpenChange={setFlashcardCreateOpen}
      />
    </div>
  )
}

const KS_REPORT_PAYLOAD: Extract<ShareCardPayload, { kind: 'report' }> = {
  kind: 'report',
  quizTitle: KS_REPORT_QUIZ.title,
  candidateName: SAMPLE_NAME,
  score: 4,
  total: 5,
  percent: 80,
  bandId: 'topper',
  missedConcepts: ['Stomata'],
  dateLabel: '21 Dec 2026',
}

const KS_REPORT_LONG_PAYLOAD: Extract<ShareCardPayload, { kind: 'report' }> = {
  kind: 'report',
  quizTitle: 'Photosynthesis, light reaction aur Calvin cycle ka poora scene',
  candidateName: 'Aarav Sharma Long Nickname Wala',
  score: 1,
  total: 5,
  percent: 20,
  bandId: 'backbencher',
  missedConcepts: [
    'Calvin cycle ka poora dark reaction',
    'Stomata aur gas exchange',
    'Chlorophyll ka absorption spectrum',
    'Limiting factors',
  ],
  dateLabel: '21 Dec 2026',
}

const KS_PROGRESS_PAYLOAD: Extract<ShareCardPayload, { kind: 'progress' }> = {
  kind: 'progress',
  name: SAMPLE_NAME,
  rankLabel: 'Topper',
  streak: 5,
  totalPoints: 640,
  dailyGoal: 50,
  solid: ['Photosynthesis', 'Light reaction'],
  learning: ['Calvin cycle', 'Stomata'],
  dateLabel: '22 Dec 2026',
}

const KS_PROGRESS_LONG_PAYLOAD: Extract<ShareCardPayload, { kind: 'progress' }> = {
  kind: 'progress',
  name: 'Aarav Sharma Long Nickname Wala Bahut Lamba Naam Jo Poster Pe Fit Nahi Hoga',
  rankLabel: 'Sharma Ji Ka Beta Level',
  streak: 128,
  totalPoints: 12480,
  dailyGoal: 100,
  solid: [
    'Photosynthesis ka poora light reaction, electron transport chain, chemiosmosis aur ATP synthase ka full detailed breakdown',
    'Calvin cycle ka dark reaction',
    'Stomata aur gas exchange',
    'Chlorophyll ka absorption spectrum',
    'Limiting factors aur rate of photosynthesis',
  ],
  learning: [
    'C4 pathway aur photorespiration',
    'Chemiosmosis ka proton gradient',
    'Photorespiration ka poora cycle aur uske effects',
  ],
  dateLabel: '22 Dec 2026',
}

const KS_PROGRESS_EMPTY_PAYLOAD: Extract<ShareCardPayload, { kind: 'progress' }> = {
  kind: 'progress',
  name: SAMPLE_NAME,
  rankLabel: 'Backbencher',
  streak: 0,
  totalPoints: 0,
  dailyGoal: 20,
  solid: [],
  learning: [],
  dateLabel: '22 Dec 2026',
}

function ShareCardSinkSample() {
  const [open, setOpen] = useState(false)
  const [payload, setPayload] = useState<ShareCardPayload | null>(null)
  const admit = KS_ADMIT_PAYLOAD
  const noop = () => undefined

  const show = (next: ShareCardPayload | null) => {
    setPayload(next)
    setOpen(true)
  }

  const shareText =
    payload && payload.kind === 'admit'
      ? `${copy.shareCard.titles.admit}: ${payload.name} · ${copy.shareCard.admit.header}`
      : payload && payload.kind === 'report'
        ? [
            copy.quiz.shareHeader.replace('{title}', payload.quizTitle),
            copy.quiz.shareScoreLine
              .replace('{score}', String(payload.score))
              .replace('{total}', String(payload.total))
              .replace('{percent}', String(payload.percent))
              .replace('{rank}', copy.quiz.reportRanks[payload.bandId]),
          ].join('\n')
        : payload && payload.kind === 'progress'
          ? buildProgressShareText(payload)
          : undefined

  return (
    <div data-slot="share-card-sample" className="flex min-w-0 flex-col gap-4">
      <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:max-w-md">
        <div className="flex min-w-0 items-center gap-2">
          <IdCardIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <p className="min-w-0 truncate font-display text-base text-foreground">
            {copy.shareCard.titles.admit} · {admit.name}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1 text-sm">
          <p className="min-w-0 font-medium text-foreground wrap-break-word">
            {admit.stageLabel} · {admit.addressLabel}
          </p>
          <p className="min-w-0 text-muted-foreground wrap-break-word">
            {admit.interests.join(', ')}
          </p>
          <p className="min-w-0 text-muted-foreground wrap-break-word">
            {admit.buddyName} ·{' '}
            {copy.shareCard.admit.vibe.replace('{level}', String(admit.roastLevel))}
          </p>
          <p className="min-w-0 text-muted-foreground wrap-break-word">
            {[admit.examGoal, admit.examDate].filter(Boolean).join(' · ')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_ADMIT_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            {copy.shareCard.titles.admit} khol
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={() => show(null)}
          >
            <Share2Icon aria-hidden="true" />
            Loading state
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_ADMIT_LONG_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            Long copy
          </Button>
          <Button
            type="button"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_REPORT_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            {copy.shareCard.titles.report} khol
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_REPORT_LONG_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            Report long copy
          </Button>
          <Button
            type="button"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_PROGRESS_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            {copy.shareCard.titles.progress} khol
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_PROGRESS_LONG_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            {copy.shareCard.titles.progress} long copy
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 gap-1.5"
            onClick={() => show(KS_PROGRESS_EMPTY_PAYLOAD)}
          >
            <Share2Icon aria-hidden="true" />
            Progress empty mastery
          </Button>
        </div>
        <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
          Phone Drawer under 768 px viewport, desktop Dialog at 768 px and up. Loading opens the
          real dialog with no payload; every other button renders the real 1080x1350 PNG. Error
          and retry below is the dialog&apos;s error body, shared with the live dialog.
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-card p-3 sm:max-w-md">
        <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
          Error state (role alert + retry)
        </span>
        <div data-slot="share-card-error-preview" className="min-w-0">
          <ShareCardErrorState role="group" onRetry={noop} />
        </div>
      </div>
      <ShareCardDialog
        open={open}
        onOpenChange={setOpen}
        payload={payload}
        shareText={shareText}
      />
    </div>
  )
}

const KS_WELCOME_MESSAGES: NiniUIMessage[] = [
  {
    id: 'ks-welcome-user',
    role: 'user',
    parts: [
      {
        type: 'text',
        text: copy.onboarding.welcomeMessage.replace(
          '{verb}',
          copy.onboarding.welcomeVerb.neutral,
        ),
      },
    ],
    metadata: { createdAt: 1_700_000_000_000, intent: 'welcome' },
  },
]

function BootSamples() {
  return (
    <div data-slot="boot-samples" className="flex min-w-0 flex-col gap-4">
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.routeLoadingLabel}
          </span>
          <div className="h-80 min-w-0 overflow-hidden rounded-xl border border-border [&_[data-slot=route-loading]]:min-h-full">
            <RouteLoadingScene />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.splashLabel}
          </span>
          <div className="relative h-[440px] min-w-0 overflow-hidden rounded-xl border border-border bg-background">
            <SplashScreen className="absolute inset-0 z-base min-h-full" />
          </div>
        </div>
      </div>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.chatSkeletonLabel}
          </span>
          <div className="flex h-[700px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
            <ChatSkeleton />
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.chatEmptySkeletonLabel}
          </span>
          <div className="flex h-[700px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
            <ChatSkeleton variant="empty" />
          </div>
        </div>
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
          {copy.kitchen.welcomeThinkingLabel}
        </span>
        <div className="flex h-80 min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
          <MessageList
            messages={KS_WELCOME_MESSAGES}
            busy
            pendingPersonaId={DEFAULT_PERSONA_ID}
          />
        </div>
      </div>
    </div>
  )
}

function SidebarRailPreview() {
  return (
    <div
      data-slot="sidebar-rail-preview"
      data-collapsible="icon"
      className="flex w-15 max-w-full min-w-0 flex-col items-center gap-1 rounded-xl border border-sidebar-border bg-sidebar p-1.5"
    >
      <SidebarProvider defaultOpen={false} className="min-h-0 w-auto">
        <SidebarMenu className="items-center gap-1">
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label={copy.sidebar.newChat}
              tooltip={copy.sidebar.newChat}
              className="sidebar-row sidebar-nav-emphasis size-11! justify-center rounded-xl border-2 border-foreground/80 bg-sidebar-primary text-sidebar-primary-foreground shadow-ink"
            >
              <PlusIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label={copy.command.trigger}
              tooltip={copy.command.trigger}
              className="sidebar-nav-link sidebar-row size-11! justify-center rounded-xl"
            >
              <SearchIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label={copy.nav.library}
              tooltip={copy.nav.library}
              className="sidebar-nav-link sidebar-row size-11! justify-center rounded-xl"
            >
              <LibraryIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              isActive
              aria-label={copy.nav.progress}
              tooltip={copy.nav.progress}
              className="sidebar-nav-link sidebar-row size-11! justify-center rounded-xl"
            >
              <TrendingUpIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label={copy.nav.characters}
              tooltip={copy.nav.characters}
              className="sidebar-nav-link sidebar-row size-11! justify-center rounded-xl"
            >
              <UsersIcon aria-hidden="true" />
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>
    </div>
  )
}

function SidebarNewChatPreview() {
  const platform = usePlatform()
  const paletteKey = copy.shortcuts.keys.palette[platform.apple ? 'mac' : 'other']
  const tooltip = (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="font-medium">{copy.sidebar.newChat}</span>
      <span className="flex items-center gap-1 text-background/80">
        <Kbd>{paletteKey}</Kbd>
        <span>{copy.sidebar.newChatShortcut}</span>
      </span>
    </span>
  )
  return (
    <div className="w-64 max-w-full min-w-0 rounded-xl border border-sidebar-border bg-sidebar p-2">
      <SidebarProvider className="min-h-0 w-full">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              type="button"
              aria-label={copy.sidebar.newChat}
              tooltip={{ children: tooltip, hidden: false }}
              className="sidebar-row sidebar-nav-emphasis min-h-11! w-full justify-start rounded-xl border-2 border-foreground/80 bg-sidebar-primary px-2.5 text-sidebar-primary-foreground shadow-ink"
            >
              <PlusIcon aria-hidden="true" />
              <span className="min-w-0 flex-1 truncate text-left">{copy.sidebar.newChat}</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarProvider>
    </div>
  )
}

function SidebarScrollPreview() {
  const scrollRef = useScrollShadows<HTMLDivElement>()
  return (
    <div
      ref={scrollRef}
      data-slot="sidebar-scroll-preview"
      className="sidebar-scroll-area h-56 w-64 max-w-full min-w-0 overflow-y-auto rounded-xl border border-sidebar-border bg-sidebar p-1 text-sidebar-foreground"
    >
      <SidebarProvider className="min-h-0 w-full">
        <SidebarMenu>
          {KS_SIDEBAR_SCROLL_THREADS.map((thread, index) => (
            <ThreadItem
              key={thread.id}
              thread={thread}
              notebooks={DEMO_NOTEBOOKS}
              active={index === 1}
              onNavigate={() => {}}
              now={KS_THREAD_TIME}
            />
          ))}
        </SidebarMenu>
      </SidebarProvider>
    </div>
  )
}

function SidebarProfilePreview() {
  return (
    <div className="flex w-64 max-w-full min-w-0 flex-col gap-1 rounded-xl border border-border bg-popover p-1 text-popover-foreground shadow-soft">
      <SidebarAccountHeader email="aarav.sharma.jee.prep.2026.long.email@student-mail-example.com" />
      <div className="flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-sm sm:min-h-9">
        <span className="min-w-0 flex-1 truncate">{copy.sidebar.profile.settings}</span>
      </div>
      <div className="flex min-h-11 items-center gap-1.5 rounded-md px-1.5 text-sm font-medium text-destructive sm:min-h-9">
        <LogOutIcon aria-hidden="true" className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">{copy.auth.account.logout}</span>
      </div>
    </div>
  )
}

/**
 * Sidebar thread row states: pinned, pending, active highlighter, long-title
 * truncation with relative time, the Yahan chhodo drop cue on the Recent
 * header and a folder row, and the inline rename frame with an empty-title
 * error.
 */
function ThreadRowSamples() {
  const [showRename, setShowRename] = useState(false)
  const [renameKey, setRenameKey] = useState(0)

  const openRename = () => {
    setRenameKey((key) => key + 1)
    setShowRename(true)
  }

  return (
    <div data-slot="thread-row-samples" className="flex min-w-0 flex-col gap-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.threadRowsLabel}
          </span>
          <div className="w-[17rem] max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-sidebar p-1 text-sidebar-foreground">
            <SidebarProvider className="min-h-0 w-full">
              <div className="flex w-full min-w-0 flex-col">
                <SidebarSection id="pinned" label={copy.sidebar.pinnedHeader}>
                  <SidebarMenu className="px-2">
                    <ThreadItem
                      thread={DEMO_THREADS[0]}
                      notebooks={DEMO_NOTEBOOKS}
                      active={false}
                      onNavigate={() => undefined}
                      now={KS_THREAD_TIME}
                    />
                  </SidebarMenu>
                </SidebarSection>
                <SidebarSection id="recent" label={copy.sidebar.recent}>
                  <SidebarMenu className="px-2">
                    <ThreadItem
                      thread={DEMO_THREADS[2]}
                      notebooks={DEMO_NOTEBOOKS}
                      active={false}
                      onNavigate={() => undefined}
                      now={KS_THREAD_TIME}
                    />
                    <ThreadItem
                      thread={KS_LONG_THREAD}
                      notebooks={DEMO_NOTEBOOKS}
                      active
                      onNavigate={() => undefined}
                      now={KS_THREAD_TIME}
                    />
                    <ThreadItem
                      thread={DEMO_THREADS[1]}
                      notebooks={DEMO_NOTEBOOKS}
                      active={false}
                      onNavigate={() => undefined}
                      now={KS_THREAD_TIME}
                    />
                  </SidebarMenu>
                </SidebarSection>
              </div>
            </SidebarProvider>
          </div>
          <p className="w-[17rem] max-w-full min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.threadRowsHint}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.threadDropLabel}
          </span>
          <div className="w-[17rem] max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-sidebar p-1 text-sidebar-foreground">
            <SidebarProvider className="min-h-0 w-full">
              <div className="flex w-full min-w-0 flex-col">
                <SidebarSection id="recent" label={copy.sidebar.recent} dropActive>
                  <SidebarMenu className="px-2">
                    <ThreadItem
                      thread={DEMO_THREADS[1]}
                      notebooks={DEMO_NOTEBOOKS}
                      active={false}
                      onNavigate={() => undefined}
                      now={KS_THREAD_TIME}
                    />
                  </SidebarMenu>
                </SidebarSection>
                <SidebarMenu className="px-2">
                  <NotebookGroup
                    notebook={DEMO_NOTEBOOKS[0]}
                    threads={[DEMO_THREADS[0], DEMO_THREADS[1]]}
                    notebooks={DEMO_NOTEBOOKS}
                    activeThreadId={null}
                    onNavigate={() => undefined}
                    onEdit={() => undefined}
                    onDelete={() => undefined}
                    now={KS_THREAD_TIME}
                    dropPreview
                  />
                </SidebarMenu>
              </div>
            </SidebarProvider>
          </div>
          <p className="w-[17rem] max-w-full min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.threadDropHint}
          </p>
        </div>

        <div className="flex min-w-0 flex-col gap-2">
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {copy.kitchen.threadRenameLabel}
          </span>
          <div className="flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-sidebar p-2 text-sidebar-foreground">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 gap-1.5 px-3"
                onClick={openRename}
              >
                <PencilIcon aria-hidden="true" />
                {copy.kitchen.threadRenameOpen}
              </Button>
              {showRename ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 px-3"
                  onClick={() => setShowRename(false)}
                >
                  {copy.kitchen.threadRenameClose}
                </Button>
              ) : null}
            </div>
            {showRename ? (
              <div className="flex min-w-0 flex-col gap-1.5">
                <ThreadRenameInput
                  key={renameKey}
                  threadId={DEMO_THREADS[1].id}
                  initialTitle={DEMO_THREADS[1].title}
                  onDone={(outcome) => {
                    setShowRename(false)
                    toast(copy.kitchen.threadRenameToast.replace('{outcome}', outcome))
                  }}
                />
                <p className="min-w-0 font-hand text-xs leading-relaxed text-muted-foreground wrap-break-word">
                  {copy.kitchen.threadRenameHint}
                </p>
              </div>
            ) : null}
          </div>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {copy.kitchen.threadMenuHint}
          </p>
        </div>
      </div>
    </div>
  )
}

/**
 * Real chat header + AI Elements message viewport in a short frame: scroll the
 * thread to see the `data-scrolled` hairline/shadow toggle, and check the long
 * title truncation (full text in the `title` attr) with 44 px icon buttons.
 */
function ChatHeaderScrollPreview() {
  const messages = useMemo(() => ksChat.get(4), [])
  const chatViewRef = useRef<HTMLDivElement>(null)
  useScrollChildFlag(chatViewRef, '[data-slot="message-scroller-viewport"]')

  return (
    <div className="flex h-[420px] min-w-0 flex-col overflow-hidden rounded-xl border border-border bg-background">
      <SidebarProvider defaultOpen={false} className="h-full min-h-0 min-w-0 flex-col">
        <div
          ref={chatViewRef}
          data-slot="chat-view"
          className="flex min-h-0 min-w-0 flex-1 flex-col"
        >
          <AppHeader
            title="Electrostatics revision: Gauss law ke sawaal, flux ke traps aur ek lamba title jo truncate hota hai"
            quiz={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 min-w-11 shrink-0 gap-1.5 px-2.5 pointer-fine:min-h-8"
                aria-label={copy.quiz.launcherTitle}
              >
                <span className="hidden sm:inline">{copy.quiz.launcherTitle}</span>
                <span className="sm:hidden">{copy.quiz.headerCta}</span>
              </Button>
            }
            actions={
              <>
                <ContextMeter tier="medium" usedTokens={24_000} />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={copy.sidebar.thread.actionsLabel}
                >
                  <MoreHorizontalIcon aria-hidden="true" />
                </Button>
              </>
            }
          />
          <MessageList messages={messages} className="min-h-0 flex-1" />
        </div>
      </SidebarProvider>
    </div>
  )
}

export function KitchenSink() {
  const theme = useSettings((state) => state.theme)
  const motionPref = useSettings((state) => state.motion)
  const copyTone = useSettings((state) => state.copyTone)
  const highlighter = useSettings((state) => state.highlighter)
  const setSettings = useSettings((state) => state.set)
  const { reduced } = useMotionPrefs()

  const [frameWidth, setFrameWidth] = useState<FrameWidth>(closestWidth)
  const [pressedTone, setPressedTone] = useState<StampTone | null>(null)
  const [slapKey, setSlapKey] = useState(0)
  const [retryCount, setRetryCount] = useState(0)
  const [notebookDialog, setNotebookDialog] = useState<{
    open: boolean
    notebook: Notebook | null
  }>({ open: false, notebook: null })

  // Query params make screenshots reproducible: ?theme=…&width=…&motion=…&tone=…
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const patch: Partial<SettingsData> = {}
    const themeParam = params.get('theme')
    if (themeParam && Object.hasOwn(THEMES, themeParam)) patch.theme = themeParam as ThemeId
    const motionParam = params.get('motion')
    if (motionParam === 'reduced' || motionParam === 'full' || motionParam === 'system') {
      patch.motion = motionParam
    }
    const toneParam = params.get('tone')
    if (toneParam === 'masti' || toneParam === 'seedha') patch.copyTone = toneParam
    const hapticsParam = params.get('haptics')
    if (hapticsParam === '1' || hapticsParam === '0') patch.haptics = hapticsParam === '1'
    const highlighterParam = params.get('highlighter')
    if (highlighterParam === '1' || highlighterParam === '0') {
      patch.highlighter = highlighterParam === '1'
    }
    const widthParam = Number(params.get('width'))
    if ((WIDTHS as readonly number[]).includes(widthParam)) {
      setFrameWidth(widthParam as FrameWidth)
    }
    if (Object.keys(patch).length > 0) {
      setSettings(patch)
      if (patch.theme) applyTheme(patch.theme)
      applyAppearance(useSettings.getState())
    }
  }, [setSettings])

  const activeTheme: ThemeId = theme === 'system' ? resolveTheme('system') : theme
  const isSeedha = copyTone === 'seedha'

  const chooseTheme = (next: ThemeId) => {
    setSettings({ theme: next })
    applyTheme(next)
  }

  const chooseTone = (next: 'masti' | 'seedha') => {
    setSettings({ copyTone: next })
  }

  const toggleReduced = () => {
    setSettings({ motion: motionPref === 'reduced' ? 'full' : 'reduced' })
  }

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <div
        data-slot="kitchen-sink"
        data-reduced={reduced ? 'true' : 'false'}
        data-copy-tone={copyTone}
        className="min-h-dvh w-full bg-background text-foreground"
      >
        <header className="sticky top-0 z-header flex flex-col gap-3 border-b border-border bg-background px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Logo />
            <span className="min-w-0 font-hand text-sm text-muted-foreground">
              Kitchen sink · dev only
            </span>
            <span className="ml-auto rounded-md border border-border px-2 py-1 font-mono text-xs text-muted-foreground">
              {activeTheme} · {frameWidth}px · {copyTone}
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <ToolbarGroup label="Theme">
              {THEME_LIST.map((item) => (
                <Button
                  key={item.id}
                  type="button"
                  size="sm"
                  variant={activeTheme === item.id ? 'tab' : 'outline'}
                  aria-pressed={activeTheme === item.id}
                  className="min-h-11"
                  onClick={() => chooseTheme(item.id)}
                >
                  {item.label}
                </Button>
              ))}
            </ToolbarGroup>

            <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-4">
              <ToolbarGroup label="Width">
                {WIDTHS.map((width) => (
                  <Button
                    key={width}
                    type="button"
                    size="sm"
                    variant={frameWidth === width ? 'tab' : 'outline'}
                    aria-pressed={frameWidth === width}
                    className="min-h-11"
                    onClick={() => setFrameWidth(width)}
                  >
                    {width}
                  </Button>
                ))}
              </ToolbarGroup>

              <ToolbarGroup label="Motion">
                <Button
                  type="button"
                  size="sm"
                  variant={reduced ? 'tab' : 'outline'}
                  aria-pressed={reduced}
                  className="min-h-11"
                  onClick={toggleReduced}
                >
                  Reduced motion
                </Button>
              </ToolbarGroup>

              <ToolbarGroup label="Copy">
                <Button
                  type="button"
                  size="sm"
                  variant={isSeedha ? 'tab' : 'outline'}
                  aria-pressed={isSeedha}
                  className="min-h-11"
                  onClick={() => chooseTone(isSeedha ? 'masti' : 'seedha')}
                >
                  Seedha mode
                </Button>
              </ToolbarGroup>
            </div>
          </div>
        </header>

        <main className="w-full overflow-x-auto overscroll-x-contain">
          <div
            data-slot="kitchen-sink-frame"
            style={{ width: `${frameWidth}px` }}
            className="mx-auto max-w-full"
          >
            <div className="flex min-w-0 flex-col gap-8 px-4 py-6 sm:px-6">
              <PageSection
                eyebrow="Brand"
                title={copy.kitchen.niniCatTitle}
                description={copy.kitchen.niniCatDescription}
              >
                <NiniCatShowcase />
              </PageSection>

              <PageSection
                eyebrow="Brand"
                title={copy.kitchen.pixelBuddiesTitle}
                description={copy.kitchen.pixelBuddiesDescription}
              >
                <PixelBuddyShowcase />
              </PageSection>

              <PageSection
                eyebrow="Brand"
                title={copy.kitchen.pixelPersonasTitle}
                description={copy.kitchen.pixelPersonasDescription}
              >
                <PersonaPixelShowcase />
              </PageSection>

              <PageSection
                eyebrow="Auth"
                title="Login & session states"
                description="Branded login card states (normal, error, pending), the auth loading desk scene and the aligned missing-config scene (docs/design-system.md §7)."
              >
                <AuthStatesSample />
              </PageSection>

              <PageSection
                eyebrow="States"
                title="Theme doodles & 404 scene"
                description="Static aria-hidden inline pixel motifs per active theme for the login, loading, empty and notFound scenes; the 404 scene with live NiNi (peek), both actions, and EmptyState's optional empty doodle layer."
              >
                <ThemeDoodlesSample />
              </PageSection>

              <PageSection
                eyebrow="Boot"
                title={copy.kitchen.bootTitle}
                description={copy.kitchen.bootDescription}
              >
                <BootSamples />
              </PageSection>

              <PageSection
                eyebrow="Experience"
                title="Share card dialog"
                description="Admit, report and progress poster PNGs in a phone Drawer (under 768 px) or desktop Dialog: all three payloads plus long and empty copy, loading state opens without a payload, ready state renders the real 1080x1350 card, and the error + retry body is previewed statically."
              >
                <ShareCardSinkSample />
              </PageSection>

              <PageSection
                eyebrow="Chrome"
                title="Buttons, tabs & badges"
                description="Upstream shadcn variants stay intact; stamp, tab and hand are Rough Copy additions."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Button>Default</Button>
                  <Button variant="outline">Outline</Button>
                  <Button variant="secondary">Secondary</Button>
                  <Button variant="ghost">Ghost</Button>
                  <Button variant="destructive">Destructive</Button>
                  <Button variant="link">Link</Button>
                  <Button variant="tab">{copy.quiz.launcherTitle}</Button>
                  <Button variant="stamp" data-tone="ok">
                    {copy.stamps.labels.ok}
                  </Button>
                  <Button variant="stamp" data-tone="redo">
                    {copy.stamps.labels.redo}
                  </Button>
                  <Button variant="stamp" data-tone="fail">
                    {copy.stamps.labels.fail}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="ghost"
                    size="icon-lg"
                    aria-label={copy.common.back}
                    className="size-11"
                  >
                    <ArrowLeftIcon />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-lg"
                    aria-label={copy.chats.searchLabel}
                    className="size-11"
                  >
                    <SearchIcon />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon-lg"
                    aria-label={copy.quiz.hintButton}
                    className="size-11"
                  >
                    <BellIcon />
                  </Button>
                  <Badge>default</Badge>
                  <Badge variant="secondary">secondary</Badge>
                  <Badge variant="outline">outline</Badge>
                  <Badge variant="destructive">destructive</Badge>
                  <Badge variant="ghost">ghost</Badge>
                  <Badge variant="hand">Dimaag Points</Badge>
                  <Badge variant="hand">{copy.memory.undo}</Badge>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title="Bubbles & sticky notes"
                description="Sticky notes: 2 px ink border, hard ink shadow, optional data-tilt and the slap."
              >
                <div className="flex min-w-0 flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-end">
                  <Bubble variant="default">
                    <BubbleContent>{copy.sidebar.newChat}</BubbleContent>
                  </Bubble>
                  <Bubble variant="secondary">
                    <BubbleContent>{copy.chat.stop}</BubbleContent>
                  </Bubble>
                  <Bubble variant="muted">
                    <BubbleContent>{copy.memory.undo}</BubbleContent>
                  </Bubble>
                  <Bubble variant="outline">
                    <BubbleContent>{copy.quiz.hintButton}</BubbleContent>
                  </Bubble>
                  <Bubble variant="destructive">
                    <BubbleContent>{copy.common.back}</BubbleContent>
                  </Bubble>
                  <Bubble variant="ghost">
                    <BubbleContent>{copy.common.saved}</BubbleContent>
                  </Bubble>
                  <Bubble variant="sticky" tilt="left">
                    <BubbleContent>{copy.sidebar.newChat}</BubbleContent>
                  </Bubble>
                  <Bubble variant="sticky" tilt="right">
                    <BubbleContent>{copy.memory.undo}</BubbleContent>
                  </Bubble>
                </div>

                <div className="flex min-w-0 flex-col gap-2">
                  <StickyNote key={slapKey} tilt="right" className="max-w-md">
                    {copy.composer.placeholders.ask.replace('{name}', 'NiNi')}
                  </StickyNote>
                  <div>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setSlapKey((key) => key + 1)}
                    >
                      Replay slap
                    </Button>
                  </div>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Feedback"
                title="Teacher stamps"
                description="Press a stamp: stampPress bounce, ink-splat fade and haptic('success') via data-tone."
              >
                <div className="flex flex-wrap items-center gap-3">
                  {(['ok', 'redo', 'fail'] as const).map((tone) => (
                    <Stamp
                      key={tone}
                      tone={tone}
                      pressed={pressedTone === tone}
                      onClick={() => setPressedTone((current) => (current === tone ? null : tone))}
                    />
                  ))}
                </div>
                <p className="min-w-0 text-sm text-muted-foreground">
                  {pickLine(copy.stamps.toasts.gotIt, 'ks-got-it')}
                </p>
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.chatTitle}
                description={copy.kitchen.chatDescription}
              >
                <ScriptedChatDemo />
              </PageSection>

              <PageSection
                eyebrow="Waiting"
                title={copy.kitchen.waitingTitle}
                description={copy.kitchen.waitingDescription}
              >
                <WaitingTheatreSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.scrollTitle}
                description={copy.kitchen.scrollDescription}
              >
                <ChatScrollSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.followupsTitle}
                description={copy.kitchen.followupsDescription}
              >
                <FollowupSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.memesTitle}
                description={copy.kitchen.memesDescription}
              >
                <MemeSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.turnChromeTitle}
                description={copy.kitchen.turnChromeDescription}
              >
                <TurnChromeSamples />
              </PageSection>

              <PageSection
                eyebrow="Learning loop"
                title={copy.kitchen.feedbackTitle}
                description={copy.kitchen.feedbackDescription}
              >
                <FeedbackStampSamples />
              </PageSection>

              <PageSection
                eyebrow="Learning loop"
                title={copy.kitchen.masteryCueTitle}
                description={copy.kitchen.masteryCueDescription}
              >
                <MasteryCueSamples />
              </PageSection>

              <PageSection
                eyebrow="Learning loop"
                title={copy.kitchen.nudgeTitle}
                description={copy.kitchen.nudgeDescription}
              >
                <IdleNudgeSample />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.notificationAskTitle}
                description={copy.kitchen.notificationAskDescription}
              >
                <NotificationAskSample />
              </PageSection>

              <PageSection
                eyebrow="Quiz"
                title={copy.kitchen.quizTitle}
                description={copy.kitchen.quizDescription}
              >
                <div className="flex min-w-0 flex-col gap-6">
                  <div className="flex min-w-0 flex-col gap-2">
                    <span className="font-hand text-xs font-bold text-muted-foreground">
                      {copy.kitchen.quizLauncherLabel}
                    </span>
                    <QuizLauncherSample />
                  </div>
                  <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizLoadingLabel}
                      </span>
                      <div className="flex w-full max-w-sm min-w-0 flex-col rounded-lg border border-border bg-popover">
                        <QuizLoadingView
                          onCancel={() => toast(copy.kitchen.quizSampleToast)}
                        />
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizErrorLabel}
                      </span>
                      <div className="flex w-full max-w-sm min-w-0 flex-col rounded-lg border border-border bg-popover">
                        <div className="flex min-w-0 flex-col overflow-y-auto px-6 py-8">
                          <QuizErrorNote
                            message={copy.quiz.errorFallback}
                            className="m-auto"
                          >
                            <Button
                              type="button"
                              className="min-h-11 w-full px-4 sm:w-auto"
                              onClick={() => toast(copy.kitchen.quizSampleToast)}
                            >
                              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                              {copy.errors.retry}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-11 w-full px-4 sm:w-auto"
                              onClick={() => toast(copy.kitchen.quizSampleToast)}
                            >
                              {copy.quiz.cancel}
                            </Button>
                          </QuizErrorNote>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex min-w-0 flex-wrap gap-4">
                    <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizLoadingStaticLabel}
                      </span>
                      <div className="flex min-w-0 flex-col rounded-lg border border-border bg-popover">
                        <QuizLoadingView
                          staticPreview
                          onCancel={() => toast(copy.kitchen.quizSampleToast)}
                        />
                      </div>
                    </div>
                    <div className="flex w-[320px] max-w-full min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizErrorLongLabel}
                      </span>
                      <div className="flex min-w-0 flex-col rounded-lg border border-border bg-popover">
                        <div className="flex min-w-0 flex-col overflow-y-auto px-6 py-8">
                          <QuizErrorNote message={copy.quiz.draftTimeout} className="m-auto">
                            <Button
                              type="button"
                              className="min-h-11 w-full px-4 sm:w-auto"
                              onClick={() => toast(copy.kitchen.quizSampleToast)}
                            >
                              <RefreshCwIcon data-icon="inline-start" aria-hidden="true" />
                              {copy.errors.retry}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-11 w-full px-4 sm:w-auto"
                              onClick={() => toast(copy.kitchen.quizSampleToast)}
                            >
                              {copy.quiz.backToApp}
                            </Button>
                          </QuizErrorNote>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizExamWaitingLabel}
                      </span>
                      <div className="h-[620px] min-w-0 overflow-hidden rounded-xl border border-border">
                        <ExamWaitingScreen
                          draftId="ks-draft"
                          onCancel={() => toast(copy.kitchen.quizSampleToast)}
                          staticPreview
                          className="h-full"
                        />
                      </div>
                    </div>
                    <div className="flex min-w-0 flex-col gap-2">
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {copy.kitchen.quizExamErrorLabel}
                      </span>
                      <div className="h-[620px] min-w-0 overflow-hidden rounded-xl border border-border">
                        <ExamErrorScreen
                          message={copy.quiz.draftTimeout}
                          canRetry
                          onRetry={() => toast(copy.kitchen.quizSampleToast)}
                          onBack={() => toast(copy.kitchen.quizSampleToast)}
                          className="h-full"
                        />
                      </div>
                    </div>
                  </div>
                  <QuizExamChromeSamples />
                  <QuizQuestionSamples />
                  <QuizChitSamples />
                  <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                    <QuizQuestionMotionSample />
                    <QuizQuestionLongSample />
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <span className="font-hand text-xs font-bold text-muted-foreground">
                      {copy.kitchen.quizResultLabel}
                    </span>
                    <QuizResultSamples />
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <span className="font-hand text-xs font-bold text-muted-foreground">
                      {copy.kitchen.quizReportLabel}
                    </span>
                    <QuizReportSamples />
                  </div>
                  <QuizBuddyPatrolSamples />
                </div>
              </PageSection>

              <PageSection
                eyebrow="Quiz"
                title={copy.kitchen.progressTitle}
                description={copy.kitchen.progressDescription}
              >
                <ProgressSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.pickersTitle}
                description={copy.kitchen.pickersDescription}
              >
                <PickerSamples />
              </PageSection>

              <PageSection
                eyebrow="Characters"
                title={copy.characters.kitchenTitle}
                description={copy.characters.kitchenDescription}
              >
                <CharacterStudioSamples />
              </PageSection>

              <PageSection
                eyebrow="Settings"
                title={copy.kitchen.settingsTitle}
                description={copy.kitchen.settingsDescription}
              >
                <SettingsSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.composerTitle}
                description={copy.kitchen.composerDescription}
              >
                <ComposerSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.attachmentsTitle}
                description={copy.kitchen.attachmentsDescription}
              >
                <AttachmentSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.emptyStateTitle}
                description={copy.kitchen.emptyStateDescription}
              >
                <EmptyStateSamples />
              </PageSection>

              <PageSection
                eyebrow="Desk"
                title={copy.kitchen.deskTitle}
                description={copy.kitchen.deskDescription}
              >
                <DeskSamples />
              </PageSection>

              <PageSection
                eyebrow="Desk rituals"
                title={copy.kitchen.ritualsTitle}
                description={copy.kitchen.ritualsDescription}
              >
                <div className="flex min-w-0 flex-col gap-4">
                  <ChaiBreakSample />
                  <EasterEggsSample />
                </div>
              </PageSection>

              <PageSection
                eyebrow="Soul"
                title={copy.kitchen.onboardingTitle}
                description={copy.kitchen.onboardingDescription}
              >
                <OnboardingSamples />
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.errorTurnTitle}
                description={copy.kitchen.errorTurnDescription}
              >
                <ErrorTurnSamples />
              </PageSection>

              <PageSection
                eyebrow="Page"
                title="Ruled sheet & highlighter"
                description="Ruled lines + red margin in tokens; bold terms swipe with hl-1 / hl-2 / hl-3."
              >
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <Highlight colorIndex={0}>hl-1 highlight</Highlight>
                  <Highlight colorIndex={1}>hl-2 highlight</Highlight>
                  <Highlight colorIndex={2}>hl-3 highlight</Highlight>
                  <span className="font-hand text-xs text-muted-foreground">
                    highlighter: {highlighter ? 'on' : 'off'}
                  </span>
                </p>

                <Message className="min-w-0">
                  <MessageAvatar className="mt-4 self-start">
                    <Mascot mood="smug" />
                  </MessageAvatar>
                  <RuledSheet>
                    <MessageHeader className="flex min-w-0 items-center gap-2">
                      <span className="font-display text-sm text-foreground">NiNi</span>
                      <span className="font-hand text-xs">abhi</span>
                    </MessageHeader>
                    <p className="min-w-0 text-[length:var(--message-size)] leading-[1.65] wrap-break-word text-foreground">
                      {copy.chat.context.mid}{' '}
                      <Highlight colorIndex={0}>Dimaag</Highlight>{' '}
                      <Highlight colorIndex={1}>highlight</Highlight>{' '}
                      <Highlight colorIndex={2}>swipe</Highlight>
                    </p>
                    <MessageFooter className="flex flex-wrap items-center gap-2">
                      <Stamp tone="ok" />
                      <Stamp tone="redo" />
                      <Stamp tone="fail" />
                    </MessageFooter>
                  </RuledSheet>
                </Message>
              </PageSection>

              <PageSection
                eyebrow="Chat"
                title={copy.kitchen.markdownTitle}
                description={copy.kitchen.markdownDescription}
              >
                <RichMarkdownSample />
              </PageSection>

              <PageSection
                eyebrow="Layout"
                title="AppFrame, PageShell, PageSection & SettingRow"
                description="Every non-chat route uses PageShell; its string title drives the tab title via usePageTitle, labels the region via aria-labelledby, and triggers the data-scrolled hairline shadow when the body scrolls. Scroll the 620 px frame to see it, and check the 320 px preview for wrapping actions."
              >
                <div className="h-[620px] min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                  <AppFrame className="h-full">
                    <PageShell
                      title="Settings demo"
                      back={
                        <Button
                          variant="ghost"
                          size="icon-lg"
                          aria-label={copy.common.back}
                          className="size-11"
                        >
                          <ArrowLeftIcon />
                        </Button>
                      }
                      actions={
                        <Button variant="outline" size="sm" className="min-h-11">
                          {copy.common.saved}
                        </Button>
                      }
                    >
                      <PageSection
                        eyebrow="Look & feel"
                        title="Preferences"
                        description={copy.settings.helpers.copyTone[0]}
                      >
                        <ItemGroup>
                          <SettingRow
                            icon={<SparklesIcon />}
                            title="Motion"
                            description={pickLine(copy.settings.helpers.motion, 'ks-row-motion')}
                            htmlFor="ks-motion"
                            actions={
                              <Switch
                                id="ks-motion"
                                aria-label="Motion"
                                checked={reduced}
                                onCheckedChange={(checked) =>
                                  setSettings({ motion: checked ? 'reduced' : 'full' })
                                }
                              />
                            }
                          />
                          <SettingRow
                            icon={<TypeIcon />}
                            title="Highlighter"
                            description="Bold terms pe highlighter swipe."
                            htmlFor="ks-highlighter"
                            actions={
                              <Switch
                                id="ks-highlighter"
                                aria-label="Highlighter"
                                checked={highlighter}
                                onCheckedChange={(checked) =>
                                  setSettings({ highlighter: checked })
                                }
                              />
                            }
                          />
                          <SettingRow
                            icon={<MoonIcon />}
                            title="Copy tone"
                            description={copy.settings.helpers.copyTone[0]}
                            actions={
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  type="button"
                                  variant={copyTone === 'masti' ? 'tab' : 'outline'}
                                  size="sm"
                                  aria-pressed={copyTone === 'masti'}
                                  className="min-h-11"
                                  onClick={() => chooseTone('masti')}
                                >
                                  Masti
                                </Button>
                                <Button
                                  type="button"
                                  variant={copyTone === 'seedha' ? 'tab' : 'outline'}
                                  size="sm"
                                  aria-pressed={copyTone === 'seedha'}
                                  className="min-h-11"
                                  onClick={() => chooseTone('seedha')}
                                >
                                  Seedha
                                </Button>
                              </div>
                            }
                          />
                        </ItemGroup>
                      </PageSection>
                      <PageSection
                        eyebrow="Rhythm"
                        title="Lamba section title jo mobile aur desktop dono pe aaram se wrap ho jaye"
                        description="Kalam eyebrow aur Figtree title ka rhythm: heading leading-snug, description max-w-prose aur text-pretty. Neeche ki dummy rows PageShell ko scroll karati hain taaki header ka data-scrolled hairline shadow dikhe."
                      >
                        <div className="grid min-w-0 gap-2 sm:grid-cols-2">
                          {Array.from({ length: 6 }, (_, index) => (
                            <div
                              key={index}
                              className="flex min-h-16 min-w-0 items-center rounded-lg border border-border bg-muted/30 px-3 text-sm text-muted-foreground"
                            >
                              Scroll row {index + 1} · data-scrolled shadow check
                            </div>
                          ))}
                        </div>
                      </PageSection>
                    </PageShell>
                  </AppFrame>
                </div>

                <div className="flex min-w-0 flex-col gap-2">
                  <span className="min-w-0 font-hand text-xs font-bold text-muted-foreground">
                    320 px PageShell · header action cluster wraps, title truncates
                  </span>
                  <div className="h-[340px] w-[320px] max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <AppFrame className="h-full">
                      <PageShell
                        title="Characters aur templates ka lamba naam"
                        back={
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            className="size-11 shrink-0"
                            aria-label={copy.common.back}
                          >
                            <ArrowLeftIcon aria-hidden="true" />
                          </Button>
                        }
                        actions={
                          <>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-11 shrink-0 px-3"
                            >
                              <UploadIcon data-icon="inline-start" aria-hidden="true" />
                              {copy.characters.import}
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="min-h-11 shrink-0 px-3"
                            >
                              <PlusIcon data-icon="inline-start" aria-hidden="true" />
                              {copy.sidebar.newFolderAction}
                            </Button>
                          </>
                        }
                      >
                        <PageSection
                          eyebrow="Compact actions"
                          title="Actions 320 px pe wrap hote hain"
                          description="Header ki height min-h-14 rehti hai; buttons agli line mein wrap ho jaate hain, kuch hide nahi hota."
                        >
                          <div className="min-h-28 rounded-lg border border-dashed border-border bg-muted/30" />
                        </PageSection>
                      </PageShell>
                    </AppFrame>
                  </div>
                </div>

                <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                  <div className="min-w-0 rounded-xl border border-border bg-background p-4">
                    <PageSection
                      eyebrow="hideEyebrowOnMobile"
                      title="Kalam eyebrow phone pe chhupta hai"
                      description="1024 px se neeche eyebrow hidden, lg se upar visible. Heading ka rhythm wahi rehta hai."
                      hideEyebrowOnMobile
                    >
                      <p className="min-w-0 text-sm text-muted-foreground">
                        Section body yahan hai. Chhote screen pe heading clean rehta hai.
                      </p>
                    </PageSection>
                  </div>
                  <div className="min-w-0 rounded-xl border border-border bg-background p-4">
                    <PageSection
                      eyebrow="hideTitleOnMobile"
                      title="Figtree title phone pe chhupta hai"
                      description="Jab section ka title page header mein already ho, tab lg se neeche title hide kar sakte hain."
                      hideTitleOnMobile
                    >
                      <p className="min-w-0 text-sm text-muted-foreground">
                        Mobile pe sirf eyebrow aur description, lg se title bhi.
                      </p>
                    </PageSection>
                  </div>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Shell"
                title="AppHeader"
                description="Chat header with 44 px sidebar trigger, truncating title (full text in title attr), desktop Shortcuts, Quiz, Dimaag meter and ⋯ slot. Scroll the preview: the header reveals the same data-scrolled hairline shadow as PageShell."
              >
                <ChatHeaderScrollPreview />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11"
                  onClick={openShortcuts}
                >
                  {copy.shortcuts.trigger}
                </Button>
                <ShortcutsDialog />
              </PageSection>

              <PageSection
                eyebrow="Shell"
                title="Shortcuts cheat sheet"
                description="Static list previews: grouped paper cards with Kalam headings and Kbd chips, a platform badge, two columns when the sheet has room, touch gesture cards with inline diagrams, the desktop Esc hint and the touch note."
              >
                <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-start">
                  <div className="flex min-w-0 flex-col gap-2 xl:flex-1">
                    <ShortcutsListPreview
                      platformId="mac"
                      columns
                      className="w-full max-w-3xl"
                    />
                    <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                      Desktop (Mac): platform badge, two-column paper cards, Kbd chips and the
                      Esc se band kar footer.
                    </p>
                  </div>
                  <div className="flex w-[340px] max-w-full min-w-0 flex-col gap-2">
                    <ShortcutsListPreview platformId="phone" className="w-full" />
                    <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                      Phone/tablet: gesture cards with inline diagrams, Tap and Swipe tags and the
                      touch note.
                    </p>
                  </div>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Shell"
                title="Sidebar threads, notebooks & command search"
                description="Thread rows with ⋯ menu, pending-title shimmer, collapsible notebook group, notebook dialog and the ⌘K palette."
              >
                <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:flex-wrap">
                  <div className="w-64 max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-sidebar p-1 text-sidebar-foreground">
                    <SidebarProvider className="min-h-0 w-full">
                      <div className="flex w-full min-w-0 flex-col">
                        <SidebarGroup className="py-1.5">
                          <SidebarGroupLabel>{copy.sidebar.pinnedHeader}</SidebarGroupLabel>
                          <SidebarGroupContent>
                            <SidebarMenu>
                              <ThreadItem
                                thread={DEMO_THREADS[0]}
                                notebooks={DEMO_NOTEBOOKS}
                                active={false}
                                onNavigate={() => {}}
                                now={KS_THREAD_TIME}
                              />
                              <ThreadItem
                                thread={DEMO_THREADS[2]}
                                notebooks={DEMO_NOTEBOOKS}
                                active={false}
                                onNavigate={() => {}}
                                now={KS_THREAD_TIME}
                              />
                            </SidebarMenu>
                          </SidebarGroupContent>
                        </SidebarGroup>
                        <SidebarSection id="recent" label={copy.sidebar.recent}>
                          <SidebarMenu className="px-2">
                            <ThreadItem
                              thread={KS_LONG_THREAD}
                              notebooks={DEMO_NOTEBOOKS}
                              active
                              onNavigate={() => {}}
                              now={KS_THREAD_TIME}
                            />
                            <ThreadItem
                              thread={DEMO_THREADS[1]}
                              notebooks={DEMO_NOTEBOOKS}
                              active={false}
                              onNavigate={() => {}}
                              now={KS_THREAD_TIME}
                            />
                          </SidebarMenu>
                        </SidebarSection>
                        <SidebarGroup className="py-1.5">
                          <SidebarGroupLabel>{copy.sidebar.notebooks}</SidebarGroupLabel>
                          <SidebarGroupContent>
                            <NotebookGroup
                              notebook={DEMO_NOTEBOOKS[0]}
                              threads={[DEMO_THREADS[0], DEMO_THREADS[1]]}
                              notebooks={DEMO_NOTEBOOKS}
                              activeThreadId={DEMO_THREADS[0].id}
                              onNavigate={() => {}}
                              onEdit={(notebook) => setNotebookDialog({ open: true, notebook })}
                              onDelete={() => {}}
                              now={KS_THREAD_TIME}
                            />
                          </SidebarGroupContent>
                        </SidebarGroup>
                      </div>
                    </SidebarProvider>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setNotebookDialog({ open: true, notebook: null })}
                    >
                      {copy.notebooks.createLabel}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => openCommandSearch()}
                    >
                      {copy.command.trigger}
                    </Button>
                  </div>
                </div>
                <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-start sm:flex-wrap">
                  <div className="flex min-w-0 flex-col gap-2">
                    <SidebarRailPreview />
                    <p className="w-56 max-w-full font-hand text-xs leading-relaxed text-muted-foreground">
                      Collapsed rail: 44 px icon targets, tooltips, active icon keeps its ink stripe.
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <SidebarNewChatPreview />
                    <p className="w-64 max-w-full font-hand text-xs leading-relaxed text-muted-foreground">
                      Naya chat: ink shadow press and a tooltip with the palette shortcut hint.
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <SidebarScrollPreview />
                    <p className="w-64 max-w-full font-hand text-xs leading-relaxed text-muted-foreground">
                      Scroll shadows fade in at the top and bottom edges of the scrolling sidebar.
                    </p>
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <SidebarProfilePreview />
                    <p className="w-64 max-w-full font-hand text-xs leading-relaxed text-muted-foreground">
                      Profile menu: long email truncates with title; Log out row stays destructive.
                    </p>
                  </div>
                </div>
                <NotebookDialog
                  open={notebookDialog.open}
                  notebook={notebookDialog.notebook}
                  onOpenChange={(open) =>
                    setNotebookDialog((current) => ({ ...current, open }))
                  }
                />
                <CommandSearch />
              </PageSection>

              <PageSection
                eyebrow="Shell"
                title={copy.kitchen.threadRowsTitle}
                description={copy.kitchen.threadRowsDescription}
              >
                <ThreadRowSamples />
              </PageSection>

              <PageSection
                eyebrow="Shell"
                title="Command palette (Doubt launcher)"
                description="Static preview of the paper palette: header input, quick action tiles (two-column on desktop, list on phones), recent chats with character avatars, relative time and pin markers, folders with new-chat shortcuts, the desktop key legend and the NiNi empty state."
              >
                <div className="flex min-w-0 flex-col gap-4 xl:flex-row xl:items-start">
                  <CommandSearchPreview
                    threads={KS_PALETTE_THREADS}
                    notebooks={KS_PALETTE_NOTEBOOKS}
                    className="w-full max-w-xl"
                  />
                  <div className="flex min-w-0 flex-wrap gap-4">
                    <div className="flex w-[340px] max-w-full min-w-0 flex-col gap-2">
                      <CommandSearchPreview
                        threads={KS_PALETTE_THREADS}
                        notebooks={KS_PALETTE_NOTEBOOKS}
                        touch
                        className="h-[520px] w-full"
                      />
                      <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                        Phone layout: single-column list, full-height scroll, no keyboard hints.
                      </p>
                    </div>
                    <div className="flex w-[340px] max-w-full min-w-0 flex-col gap-2">
                      <CommandSearchPreview
                        empty
                        touch
                        initialQuery="quantum thermodynamics"
                        className="w-full"
                      />
                      <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                        Empty state: NiNi peeking, a plain-first line and the Naya chat shuru kar
                        action tile.
                      </p>
                    </div>
                  </div>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Status"
                title="Offline notice, storage banner & toasts"
                description="In-flow shell strips: the offline notice sits above route headers and disappears on online; the torn amber storage banner stays until storage recovers. Both states are forced here so they can be checked in every theme."
              >
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="font-hand text-xs font-bold text-muted-foreground">
                    Offline notice · in-flow above headers, no overlap
                  </span>
                  <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <OfflineNotice offline />
                    <div className="flex min-h-14 min-w-0 items-center gap-2 border-b border-border bg-background px-4">
                      <span className="min-w-0 shrink-0 font-sans text-base font-semibold text-foreground">
                        Chat
                      </span>
                      <span className="min-w-0 text-xs text-muted-foreground wrap-break-word">
                        Header neeche shift hota hai, cover nahi
                      </span>
                    </div>
                    <div className="flex min-h-20 items-center px-4 text-sm text-muted-foreground">
                      Route content
                    </div>
                  </div>
                  <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <OfflineNotice offline line={copy.status.offline.pool[1]} />
                  </div>
                  <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                    Long-copy stress: second pool line wraps inside the strip. Live transitions
                    show inside the AppFrame frames above when the browser goes offline.
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="font-hand text-xs font-bold text-muted-foreground">
                    Storage banner · torn amber sticky strip, both unhealthy states
                  </span>
                  <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <StorageBanner health="nearly-full" />
                  </div>
                  <div className="min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <StorageBanner health="unavailable" />
                  </div>
                  <div className="w-[360px] max-w-full min-w-0 overflow-hidden rounded-xl border border-border bg-background">
                    <StorageBanner health="nearly-full" />
                  </div>
                  <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                    360 px container: the hint wraps and the 44 px backup button drops below it
                    instead of covering controls (container query, so the preview matches a phone).
                  </p>
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                  <span className="font-hand text-xs font-bold text-muted-foreground">
                    Toast audit · success, error and long Hinglish
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => toast.success(copy.data.exportDone)}
                    >
                      Success toast
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => toast.error(copy.data.importSaveFailed)}
                    >
                      Error toast (long)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11"
                      onClick={() => toast(copy.data.storageWarn)}
                    >
                      Neutral toast
                    </Button>
                  </div>
                  <p className="font-hand text-xs leading-relaxed text-muted-foreground">
                    Desktop bottom-right, phone bottom-centre above the safe area; long lines wrap
                    inside max-width and the chat composer lifts toasts with --toast-lift.
                  </p>
                </div>
              </PageSection>

              <PageSection
                eyebrow="States"
                title="Empty, error & loading"
                description="Every list and route gets an empty state and an error state that says what to do next."
              >
                <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                  <EmptyState
                    mood="curious"
                    title={copy.empty.welcome.namedHeadline.replace('{name}', SAMPLE_NAME)}
                    description={copy.memory.empty}
                    actions={
                      <Button className="min-h-11">{copy.sidebar.newChat}</Button>
                    }
                  />
                  <ErrorState
                    error={{ code: 'RATE_LIMITED' }}
                    onRetry={() => setRetryCount((count) => count + 1)}
                  />
                </div>
                <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                  <EmptyState
                    mood="thinking"
                    title={copy.empty.library}
                    description={copy.empty.characters}
                  />
                  <ErrorState
                    error={null}
                    actions={
                      <Button variant="outline" className="min-h-11">
                        {copy.empty.notFoundCta}
                      </Button>
                    }
                  />
                </div>
                {retryCount > 0 ? (
                  <p className="font-mono text-xs text-muted-foreground">
                    retry clicks: {retryCount}
                  </p>
                ) : null}
              </PageSection>

              <PageSection
                eyebrow="Thinking"
                title="Trace, shimmer & skeleton"
                description="Reasoning line shimmer while running; per-character texture; skeleton same shape as content."
              >
                <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card px-4 py-3">
                  <Trace>
                    <TraceLine status="running">
                      <TraceIcon>
                        <Spinner />
                      </TraceIcon>
                      <TraceTitle>
                        {pickLine(copy.thinking.labels.nini, 'ks-thinking-row')}
                      </TraceTitle>
                    </TraceLine>
                  </Trace>
                  <p className="shimmer w-fit max-w-full text-sm text-muted-foreground">
                    {pickLine(copy.empty.loading.docExtraction, 'ks-loading-row', {
                      n: '2',
                      total: '8',
                    })}
                  </p>
                  <div
                    role="status"
                    aria-label={copy.empty.loading.skeletonAria}
                    className="flex flex-col gap-2"
                  >
                    <Skeleton className="h-4 w-2/3" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-4/5" />
                  </div>
                </div>
              </PageSection>

              <PageSection
                eyebrow="Study"
                title="Sources, Inline Citation & Mera Stash"
                description="Kitab ke page tray over source-document parts (desktop open, phone compact, long 320 px), [S1] highlighter Inline Citation chips with scannable hover cards (title, page, snippet; tap on phones), DocCard states and the StashPicker preview."
              >
                <SourcesAndStashSamples />
              </PageSection>

              <PageSection
                eyebrow="Study"
                title="Mera Stash: paper inbox, upload chits & doc groups"
                description="Paper inbox tray (live drag highlight and a 320 px dragging state with data-dragover, no layout shift), upload chits for queued, extracting pages, extracting text, saving, saved and failed states with inline errors plus Retry / Hata de, collapsible doc groups with folder icon, tint and count, and the NiNi desk empty state with the existing copy, drag/chat hint and one upload CTA. Reduced motion: no bounce or movement, drag highlight colour-only."
              >
                <StashInboxSamples />
              </PageSection>

              <PageSection
                eyebrow="Study"
                title={copy.kitchen.stashDocsTitle}
                description={copy.kitchen.stashDocsDescription}
              >
                <StashDocsSamples />
              </PageSection>

              <PageSection
                eyebrow="Study"
                title="Folder workspace: cover, tabs, subfolders & brief"
                description="Paper folder workspace: tinted cover strip with folder icon, chat count, parent breadcrumb and new chat CTA; section tabs with count badges and a highlighter indicator (tab panels rise 6 px and fade, fade only under reduced motion); subfolder cards; sticky-note empty folder with both actions; Brief paper note editor with helper title, live counter and save states; and the shared FolderBrowser in a 320 px frame. Folder Files reuses StashPaperInbox, StashUploadList and DocCard from the Stash previews above."
              >
                <FolderWorkspaceSamples />
              </PageSection>

              <PageSection
                eyebrow="Study"
                title="Folder dialog & folder menus"
                description="Paper folder dialog openers (create, edit, subfolder, long folder name and the delete confirm with cancel as the safe default), live move-to-folder menus with tinted folder icons, nested indent, filter input past six folders, current folder check, remove and new-folder rows, plus a sidebar folder row with the hover overlay and edit / destructive delete menu. Phone gets the bottom Drawer, desktop the centred Dialog; every menu row is 44 px."
              >
                <NotebookDialogSamples />
              </PageSection>

              <PageSection
                eyebrow="Study"
                title={copy.kitchen.chatsTitle}
                description={copy.kitchen.chatsDescription}
              >
                <AllChatsSamples />
              </PageSection>

              <PageSection
                eyebrow="Memory"
                title={copy.kitchen.memoryTitle}
                description={copy.kitchen.memoryDescription}
              >
                <MemorySamples />
              </PageSection>

              <PageSection
                eyebrow="Studio tools"
                title="Mini game, Cheat sheet, 1-page visual & Flashcards"
                description="Sandboxed game frame, compact chit-style cheat sheet, the landscape 16:9 visual poster and the flashcard viewer states: flip card faces (washi tape, tone spine, paper sheen, readable back, 320 px long Hinglish stress), progress legend with the desktop keyboard hint, completion card variants and a live viewer opener. Reduced motion swaps the flip for a fade and skips confetti."
              >
                <div className="flex min-w-0 flex-col gap-4">
                  <div className="aspect-video w-full max-w-xl overflow-hidden rounded-xl border-2 border-foreground/80 bg-paper shadow-ink">
                    <ArtifactFrame html={KS_GAME_HTML} title="Kitchen sink mini game" kind="game" />
                  </div>
                  <CheatSheetSheet sheet={KS_STUDIO_CHEAT} />
                  <div className="visual-sheet-wrap visual-sheet-wrap-portrait mx-auto w-full">
                    <VisualSheet visual={KS_STUDIO_VISUAL} />
                  </div>
                  <FlashcardsSinkSample />
                </div>
              </PageSection>

              <PageSection
                eyebrow="Studio"
                title="Viewer chrome, frame loading & repair notes"
                description="Shared viewer header (kind tile, kicker, title + topic, grouped 44 px actions with tooltips) at full width and 320 px, paper sheet loading skeletons shaped like each artifact kind, calm frame load error note and repair workshop notes with Browser errors collapsible. The ready frame is above in Studio tools; reduced motion holds shimmer, spin and pulse still."
              >
                <StudioViewerSamples />
              </PageSection>

              <PageSection
                eyebrow="Studio"
                title="NiNi ka workshop"
                description="Create dialog workshop: paper prompt page, inspiration chips that only fill the prompt, stage checklist mapped to real pipeline events, ready tick and failure retry card. Phone full-height Drawer, desktop Dialog."
              >
                <StudioWorkshopSamples />
              </PageSection>

              <PageSection
                eyebrow="Studio"
                title="Folder dialog & fullscreen exit"
                description="Paper folder form: live preview strip, inline validation, 44 px icon and colour pickers and shuffle, phone bottom Drawer and desktop Dialog with the same create/edit folder operations. The pseudo-fullscreen header preview above shows the visible Fullscreen band exit label on narrow widths."
              >
                <StudioFolderSamples />
              </PageSection>

              <PageSection
                eyebrow="Studio"
                title="Artifact shelf: library cards, covers & empty states"
                description="Collectible project cards for games, cheat sheets and visuals: deterministic generated covers hashed from kind and existing metadata, kind chip, title, topic, folder chip, updated date, touch-visible shared menu, equal heights, 44 px open target, fine-pointer hover lift and a 30 ms first-screen stagger (static under reduced motion). Flashcard deck cards keep their fanned preview with a tone strip, legible first-question slip, card count badge, folder chip, updated date and shared touch menu. HTML visuals get the generated cover, legacy React visuals keep their poster thumbnail; the empty states show blank covers (or fanned blank deck cards for flashcards), live NiNi, a plain hint and one create CTA. 320 px long-copy stress and matching card-shaped skeletons included."
              >
                <StudioLibrarySamples />
              </PageSection>

              <PageSection
                eyebrow="Copy deck"
                title="Masti vs Seedha"
                description="pickLine rotates by key for masti; Seedha mode always shows each pool's plain first line."
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="hand">tone: {copyTone}</Badge>
                  <Button
                    type="button"
                    size="sm"
                    variant={isSeedha ? 'outline' : 'tab'}
                    className="min-h-11"
                    aria-pressed={!isSeedha}
                    onClick={() => chooseTone(isSeedha ? 'masti' : 'seedha')}
                  >
                    {isSeedha ? 'Masti mode' : 'Seedha mode'}
                  </Button>
                </div>
                <ul className="flex min-w-0 flex-col gap-2">
                  {COPY_SAMPLES.map((sample) => (
                    <li
                      key={sample.key}
                      className="flex min-w-0 flex-col gap-0.5 rounded-md border border-border bg-card px-3 py-2"
                    >
                      <span className="font-hand text-xs font-bold text-muted-foreground">
                        {sample.label}
                      </span>
                      <span className="min-w-0 text-sm wrap-break-word">
                        {pickLine(sample.pool, sample.key, sample.vars)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="flex min-w-0 flex-col gap-1 text-sm">
                  <span className="font-hand text-xs font-bold text-muted-foreground">
                    g() verb gender
                  </span>
                  <span className="min-w-0 wrap-break-word">
                    bhai → samjha · behen → samjhi · dost → samajh aaya
                  </span>
                </div>
              </PageSection>

              <p className="font-mono text-xs text-muted-foreground">
                Konami code in kitchen sink only: confetti. (Dev joke, never in prod copy.)
              </p>
            </div>
          </div>
        </main>
      </div>
    </MotionConfig>
  )
}

export default KitchenSink
