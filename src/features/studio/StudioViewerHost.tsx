// Global host that renders the active full-screen viewer (game, cheat sheet,
// visualisation or flashcard deck) above the app shell. Loaded lazily by AppProviders.
import { Suspense, lazy } from 'react'
import type { StudioKind } from '@/lib/db'
import { useStudioViewer } from '@/stores/studio-viewer'
import { ArtifactFrameSkeleton } from './ArtifactFrame'

const GamePlayer = lazy(() =>
  import('./GamePlayer').then((module) => ({ default: module.GamePlayer })),
)
const CheatSheetViewer = lazy(() =>
  import('./CheatSheetViewer').then((module) => ({ default: module.CheatSheetViewer })),
)
const VisualViewer = lazy(() =>
  import('./VisualViewer').then((module) => ({ default: module.VisualViewer })),
)
const FlashcardViewer = lazy(() =>
  import('./FlashcardViewer').then((module) => ({ default: module.FlashcardViewer })),
)

function ViewerFallback({ kind }: { kind: StudioKind }) {
  return (
    <div
      data-slot="studio-viewer-boot"
      aria-busy="true"
      className="fixed inset-0 z-dialog flex min-h-0 flex-col bg-paper pt-[max(env(safe-area-inset-top),0.75rem)] pb-[max(env(safe-area-inset-bottom),0.75rem)] pl-[max(env(safe-area-inset-left),0.75rem)] pr-[max(env(safe-area-inset-right),0.75rem)]"
    >
      <ArtifactFrameSkeleton kind={kind} announce className="min-h-0 flex-1" />
    </div>
  )
}

export function StudioViewerHost() {
  const active = useStudioViewer((state) => state.active)
  const close = useStudioViewer((state) => state.close)
  const updateGame = useStudioViewer((state) => state.updateGame)
  const updateCheatSheet = useStudioViewer((state) => state.updateCheatSheet)
  const updateVisual = useStudioViewer((state) => state.updateVisual)
  const updateFlashcard = useStudioViewer((state) => state.updateFlashcard)

  if (!active) return null

  return (
    <Suspense fallback={<ViewerFallback kind={active.kind} />}>
      {active.kind === 'game' ? (
        <GamePlayer
          game={active.record}
          onOpenChange={(open) => {
            if (!open) close()
          }}
          onUpdated={updateGame}
        />
      ) : active.kind === 'cheatsheet' ? (
        <CheatSheetViewer
          sheet={active.record}
          onOpenChange={(open) => {
            if (!open) close()
          }}
          onUpdated={updateCheatSheet}
        />
      ) : active.kind === 'visual' ? (
        <VisualViewer
          visual={active.record}
          onOpenChange={(open) => {
            if (!open) close()
          }}
          onUpdated={updateVisual}
        />
      ) : (
        <FlashcardViewer
          key={active.record.id}
          deck={active.record}
          onOpenChange={(open) => {
            if (!open) close()
          }}
          onUpdated={updateFlashcard}
        />
      )}
    </Suspense>
  )
}
