// Top-level route for opening a saved studio artifact in its own browser tab:
// /studio/:kind/:id. Loads the record from Dexie (same origin) and renders the
// stored HTML only inside the sandboxed ArtifactFrame at full viewport; the
// generated code never runs on the app origin.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  ArrowLeftIcon,
  Gamepad2Icon,
  NotebookPenIcon,
  PresentationIcon,
} from 'lucide-react'
import { cn } from 'cn'
import type { StudioArtifactKind, StudioArtifactMeta } from '@shared/types'
import { buttonVariants } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { getCheatSheet, getGame, getVisual } from '@/lib/repos/studio'
import { ArtifactFrame } from './ArtifactFrame'

type OpenState =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'legacy' }
  | { status: 'ready'; html: string; title: string; topic: string; meta?: StudioArtifactMeta }

const LIBRARY_PATH: Record<StudioArtifactKind, string> = {
  game: '/games',
  cheatsheet: '/cheatsheets',
  visual: '/visualisations',
}

function isStudioKind(value: string | undefined): value is StudioArtifactKind {
  return value === 'game' || value === 'cheatsheet' || value === 'visual'
}

function KindIcon({ kind }: { kind: StudioArtifactKind }) {
  if (kind === 'game') return <Gamepad2Icon className="size-5" aria-hidden="true" />
  if (kind === 'cheatsheet') return <NotebookPenIcon className="size-5" aria-hidden="true" />
  return <PresentationIcon className="size-5" aria-hidden="true" />
}

function kindTile(kind: StudioArtifactKind): string {
  if (kind === 'game') return 'bg-hl-1 text-hl-ink'
  if (kind === 'cheatsheet') return 'bg-sticky text-foreground'
  return 'bg-hl-2 text-hl-ink'
}

export function StudioOpenRoute() {
  const params = useParams()
  const kindParam = params.kind
  const id = params.id
  const kind = isStudioKind(kindParam) ? kindParam : null
  const [state, setState] = useState<OpenState>({ status: 'loading' })
  const t = copy.studio.openRoute

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      if (!kind || !id) {
        setState({ status: 'missing' })
        return
      }
      setState({ status: 'loading' })
      const record =
        kind === 'game'
          ? await getGame(id)
          : kind === 'cheatsheet'
            ? await getCheatSheet(id)
            : await getVisual(id)
      if (cancelled) return
      if (!record) {
        setState({ status: 'missing' })
        return
      }
      const html = record.html
      if (!html) {
        setState({ status: 'legacy' })
        return
      }
      setState({ status: 'ready', html, title: record.title, topic: record.topic, meta: record.meta })
      document.title = t.tabTitle.replace('{name}', record.title)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [kind, id, t.tabTitle])

  const libraryPath = LIBRARY_PATH[kind ?? 'game']

  if (state.status === 'ready' && kind) {
    return (
      <div
        data-slot="studio-open-route"
        className="flex h-dvh min-h-0 flex-col bg-background"
      >
        <header className="flex shrink-0 items-center gap-2 border-b-2 border-foreground/80 bg-paper px-2 py-2 pt-[max(env(safe-area-inset-top),0.5rem)] sm:px-4">
          <Link
            to={libraryPath}
            className={cn(
              buttonVariants({ variant: 'outline', size: 'sm' }),
              'min-h-11 shrink-0 gap-1.5 px-2.5 text-xs sm:text-sm',
            )}
          >
            <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
            {t.back}
          </Link>
          <span
            aria-hidden="true"
            className={cn(
              'flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 shadow-ink',
              kindTile(kind),
            )}
          >
            <KindIcon kind={kind} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="min-w-0 truncate font-display text-base leading-tight text-foreground sm:text-lg">
              {state.title}
            </h1>
            <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:text-xs">
              {state.topic && state.topic !== state.title ? state.topic : (state.meta?.artStyle ?? '')}
            </p>
          </div>
        </header>
        <ArtifactFrame
          html={state.html}
          title={state.title}
          kind={kind}
          className="relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper"
        />
      </div>
    )
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-5 py-10 text-center">
      {state.status === 'loading' ? (
        <p
          role="status"
          className="flex items-center gap-2 font-hand text-sm text-muted-foreground"
        >
          <Spinner className="size-5" />
          {t.loading}
        </p>
      ) : (
        <>
          <span
            aria-hidden="true"
            className={cn(
              'flex size-14 items-center justify-center rounded-2xl border-2 border-foreground/80 shadow-ink',
              kind ? kindTile(kind) : 'bg-hl-1 text-hl-ink',
            )}
          >
            {kind ? <KindIcon kind={kind} /> : <PresentationIcon className="size-5" />}
          </span>
          <h1 className="min-w-0 max-w-md font-display text-xl leading-tight text-foreground wrap-break-word">
            {state.status === 'legacy' ? t.legacyTitle : t.missingTitle}
          </h1>
          <p className="min-w-0 max-w-sm font-hand text-sm leading-relaxed text-muted-foreground wrap-break-word">
            {state.status === 'legacy' ? t.legacyBody : t.missingBody}
          </p>
          <Link
            to={libraryPath}
            className={cn(buttonVariants({ variant: 'default' }), 'min-h-11 px-4')}
          >
            {t.openLibrary}
          </Link>
        </>
      )}
    </main>
  )
}

export default StudioOpenRoute
