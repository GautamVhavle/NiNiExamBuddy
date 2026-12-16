// Full-screen game player dialog: sandboxed game iframe, How to play panel with
// concept explanation, HTML export and an in-place "request changes" flow.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { toast } from 'sonner'
import {
  CircleHelpIcon,
  DownloadIcon,
  Gamepad2Icon,
  LoaderCircleIcon,
  WandSparklesIcon,
  XIcon,
} from 'lucide-react'
import { LIMITS } from '@shared/limits'
import type { StudioModelChoice } from '@shared/types'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { copy } from '@/copy'
import { ChoiceGroup } from '@/features/settings/ChoiceGroup'
import { usePersonas } from '@/features/personas/usePersonas'
import { errorMessage, isAborted, streamStudio } from '@/lib/api'
import type { GameRecord } from '@/lib/db'
import { getGame, saveGame, updateGame } from '@/lib/repos/studio'
import { useSettings } from '@/stores/settings'
import { ArtifactSurface } from './ArtifactSurface'
import { metaFromArtifact } from './artifact-meta'
import type { ArtifactHealthyState } from './ArtifactSurface'
import { buildStudioBaseRequest, detectStudioDevice } from './context'
import { downloadArtifactHtml } from './game-export'
import { StudioViewerActions } from './StudioViewerActions'
import { useFullscreen } from './use-fullscreen'

const MODEL_ORDER: readonly StudioModelChoice[] = ['auto', 'fast', 'pro']

export type GamePlayerProps = {
  game: GameRecord | null
  onOpenChange: (open: boolean) => void
  onUpdated: (record: GameRecord) => void
}

export function GamePlayer({ game, onOpenChange, onUpdated }: GamePlayerProps) {
  const { get: getPersona } = usePersonas()
  const fullscreen = useFullscreen()
  const panelTitleId = useId()
  const changesId = useId()
  const changeHintId = useId()
  const abortChangeRef = useRef<AbortController | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [changesOpen, setChangesOpen] = useState(false)
  const [changeText, setChangeText] = useState('')
  const [changeModel, setChangeModel] = useState<StudioModelChoice>('auto')
  const [changeError, setChangeError] = useState<string | null>(null)
  const [changing, setChanging] = useState(false)

  const playerCopy = copy.studio.gamePlayer
  const commonCopy = copy.studio.common

  useEffect(() => {
    setHelpOpen(false)
    setChangesOpen(false)
    setChanging(false)
    setChangeError(null)
    abortChangeRef.current?.abort()
    abortChangeRef.current = null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game?.id])

  useEffect(() => {
    return () => {
      abortChangeRef.current?.abort()
    }
  }, [])

  const closeChanges = useCallback(() => {
    abortChangeRef.current?.abort()
    abortChangeRef.current = null
    setChanging(false)
    setChangeError(null)
    setChangesOpen(false)
  }, [])

  const closePanel = useCallback(() => {
    if (changesOpen) closeChanges()
    else setHelpOpen(false)
  }, [changesOpen, closeChanges])

  const handleDialogChange = useCallback(
    (next: boolean) => {
      if (next) return
      abortChangeRef.current?.abort()
      onOpenChange(false)
    },
    [onOpenChange],
  )

  const handleArtifactHealthy = useCallback(
    async ({ html, meta }: ArtifactHealthyState) => {
      if (!game) return
      try {
        const existing = await getGame(game.id)
        if (!existing) {
          const saved = await saveGame({ ...game, html, ...(meta ? { meta } : {}) })
          if (saved) toast.success(copy.studio.create.savedGame)
          return
        }
        if (existing.html === html) return
        const updated: GameRecord = {
          ...game,
          html,
          ...(meta ? { meta } : {}),
          updatedAt: Date.now(),
        }
        const { id: _id, ...patch } = updated
        const saved = await updateGame(game.id, patch)
        if (!saved) return
        toast.success(copy.studio.repair.fixed)
        onUpdated(updated)
      } catch {
        toast.error(copy.studio.create.failed)
      }
    },
    [game, onUpdated],
  )

  if (!game) return null

  const openChanges = () => {
    setHelpOpen(false)
    setChangeText('')
    setChangeModel(game.model ?? 'auto')
    setChangeError(null)
    setChanging(false)
    setChangesOpen(true)
  }

  const handleExport = () => {
    try {
      downloadArtifactHtml(game, 'nini-game')
      toast.success(playerCopy.exported)
    } catch {
      toast.error(playerCopy.exportFailed)
    }
  }

  const handleRevise = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (changing) return
    const trimmed = changeText.trim().slice(0, LIMITS.studioPromptChars)
    if (!trimmed) {
      setChangeError(playerCopy.changesNeedText)
      return
    }
    setChangeError(null)
    setChanging(true)
    const controller = new AbortController()
    abortChangeRef.current = controller

    const run = async () => {
      try {
        const settings = useSettings.getState()
        const persona = getPersona(game.personaId)
        const device = { ...detectStudioDevice(), formFactor: game.device }
        const base = await buildStudioBaseRequest({
          prompt: trimmed,
          model: changeModel,
          tier: settings.defaultTier,
          persona,
          threadId: game.sourceThreadId ?? null,
          messages: [],
          device,
        })
        if (controller.signal.aborted) return
        const artifact = await streamStudio(
          '/api/studio/revise',
          {
            ...base,
            ...(game.topic ? { topic: game.topic } : {}),
            kind: 'game',
            previousHtml: game.html,
            title: game.title,
          },
          () => undefined,
          controller.signal,
        )
        if (controller.signal.aborted) return
        const updated: GameRecord = {
          ...game,
          title: artifact.title.trim() || game.title,
          topic: artifact.topic.trim() || game.topic,
          description: artifact.description,
          howToPlay: artifact.howToPlay ?? [],
          explanation: '',
          html: artifact.html,
          meta: metaFromArtifact(artifact),
          personaId: persona.id,
          personaName: persona.name,
          personaEmoji: persona.emoji,
          model: changeModel,
          revisions: (game.revisions ?? 0) + 1,
          updatedAt: Date.now(),
        }
        const { id: _id, ...patch } = updated
        const saved = await updateGame(game.id, patch)
        if (!saved) throw new Error(playerCopy.changesFailed)
        toast.success(playerCopy.changesDone)
        setChanging(false)
        setChangesOpen(false)
        abortChangeRef.current = null
        onUpdated(updated)
      } catch (caught) {
        if (controller.signal.aborted || isAborted(caught)) return
        const message = errorMessage(caught)
        setChanging(false)
        setChangeError(message)
        toast.error(playerCopy.changesFailed)
      } finally {
        if (abortChangeRef.current === controller) abortChangeRef.current = null
      }
    }
    void run()
  }

  const modelOptions = MODEL_ORDER.map((value) => ({
    value,
    label: copy.studio.models.options[value].label,
  }))

  return (
    <Dialog open onOpenChange={handleDialogChange}>
      <DialogContent
        showCloseButton={false}
        data-slot="game-player"
        data-pseudo-fullscreen={fullscreen.pseudo ? '' : undefined}
        onKeyDownCapture={(event) => {
          if (event.key !== 'Escape' || (!helpOpen && !changesOpen)) return
          event.preventDefault()
          event.stopPropagation()
          closePanel()
        }}
        className="fixed top-0 left-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-none border-0 bg-background p-0 data-[pseudo-fullscreen]:z-[999] sm:max-w-none"
      >
        <DialogDescription className="sr-only">{game.description}</DialogDescription>
        <header className="flex shrink-0 flex-col gap-2 border-b-2 border-foreground/80 bg-paper px-2 pt-[max(env(safe-area-inset-top),0.5rem)] pb-2 sm:flex-row sm:items-center sm:gap-3 sm:px-4">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0"
              aria-label={playerCopy.closeAria}
              onClick={() => handleDialogChange(false)}
            >
              <XIcon aria-hidden="true" />
            </Button>
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-1 text-hl-ink shadow-ink"
            >
              <Gamepad2Icon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <DialogTitle className="min-w-0 truncate font-display text-base leading-tight text-foreground sm:text-lg">
                {game.title}
              </DialogTitle>
              <p className="min-w-0 truncate font-hand text-[0.68rem] leading-tight text-muted-foreground sm:text-xs">
                {game.topic && game.topic !== game.title ? `${game.topic} · ` : ''}
                {game.meta?.artStyle ?? ''}
                {game.revisions > 0
                  ? `${game.topic || game.meta?.artStyle ? ' · ' : ''}${playerCopy.revisionsBadge.replace('{version}', String(game.revisions + 1))}`
                  : ''}
              </p>
            </div>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-0.5 sm:shrink-0 sm:flex-nowrap sm:justify-end sm:gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 gap-1 px-2 text-xs sm:gap-1.5 sm:px-2.5 sm:text-sm"
              aria-label={playerCopy.howToPlay}
              onClick={() => {
                setChangesOpen(false)
                setHelpOpen(true)
              }}
            >
              <CircleHelpIcon data-icon="inline-start" aria-hidden="true" />
              {playerCopy.howToPlay}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 gap-1 px-2 text-xs sm:gap-1.5 sm:px-2.5 sm:text-sm"
              aria-label={playerCopy.exportAria}
              onClick={handleExport}
            >
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
              {playerCopy.export}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="min-h-11 shrink-0 gap-1 px-2 text-xs sm:gap-1.5 sm:px-2.5 sm:text-sm"
              aria-label={copy.studio.games.requestChanges}
              onClick={openChanges}
            >
              <WandSparklesIcon data-icon="inline-start" aria-hidden="true" />
              {playerCopy.requestChanges}
            </Button>
            <StudioViewerActions
              kind="game"
              recordId={game.id}
              recordTitle={game.title}
              fullscreen={fullscreen}
            />
          </div>
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
          <ArtifactSurface
            key={game.id}
            target={{
              kind: 'game',
              title: game.title,
              topic: game.topic,
              prompt: game.prompt,
              personaId: game.personaId,
              model: game.model,
              device: game.device,
              sourceThreadId: game.sourceThreadId ?? null,
              meta: game.meta,
            }}
            html={game.html}
            className="relative h-full min-h-0 w-full flex-1 overflow-hidden bg-paper"
            onHealthy={handleArtifactHealthy}
          />

          {helpOpen ? (
            <div className="absolute inset-0 z-overlay flex justify-end">
              <button
                type="button"
                tabIndex={-1}
                aria-label={playerCopy.panelClose}
                className="absolute inset-0 cursor-default bg-ink-shadow/35 backdrop-blur-[1px] animate-in fade-in duration-150 motion-reduce:animate-none"
                onClick={closePanel}
              />
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={panelTitleId}
                data-slot="game-how-to-play"
                className="relative z-dialog flex h-full w-full max-w-md min-w-0 flex-col border-l-2 border-foreground/80 bg-paper shadow-soft animate-in slide-in-from-right-2 duration-200 motion-reduce:animate-none"
              >
                <header className="flex shrink-0 items-center gap-2 border-b border-rule/70 px-4 py-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-2 text-hl-ink"
                  >
                    <CircleHelpIcon className="size-4" />
                  </span>
                  <h2
                    id={panelTitleId}
                    className="min-w-0 flex-1 font-display text-lg leading-tight text-foreground"
                  >
                    {playerCopy.howToPlayTitle}
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={playerCopy.panelClose}
                    autoFocus
                    onClick={closePanel}
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                </header>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                  <div className="flex min-w-0 flex-col gap-4">
                    <p className="min-w-0 text-sm leading-relaxed text-foreground wrap-break-word">
                      {playerCopy.howToPlayIntro}
                    </p>
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="font-hand">
                        {playerCopy.deviceBadge.replace(
                          '{device}',
                          copy.studio.device.badge[game.device],
                        )}
                      </Badge>
                      <Badge variant="hand" className="font-hand">
                        {game.personaEmoji} {game.personaName}
                      </Badge>
                      {game.meta?.mechanic ? (
                        <Badge variant="outline" className="font-hand">
                          {game.meta.mechanic}
                        </Badge>
                      ) : null}
                      {game.meta?.artStyle ? (
                        <Badge variant="outline" className="font-hand">
                          {game.meta.artStyle}
                        </Badge>
                      ) : null}
                    </div>
                    {game.howToPlay.length > 0 ? (
                      <section className="flex min-w-0 flex-col gap-2">
                        <h3 className="font-hand text-sm font-bold text-muted-foreground">
                          {playerCopy.controlsTitle}
                        </h3>
                        <ol className="flex min-w-0 flex-col gap-2">
                          {game.howToPlay.map((step, index) => (
                            <li
                              key={`${index}-${step.slice(0, 16)}`}
                              className="flex min-w-0 items-start gap-2.5 rounded-lg border border-border bg-card px-2.5 py-2"
                            >
                              <span
                                aria-hidden="true"
                                className="flex size-6 shrink-0 items-center justify-center rounded-full border border-foreground/70 bg-hl-1 font-display text-xs text-hl-ink"
                              >
                                {index + 1}
                              </span>
                              <span className="min-w-0 flex-1 text-sm leading-snug text-foreground wrap-break-word">
                                {step}
                              </span>
                            </li>
                          ))}
                        </ol>
                      </section>
                    ) : null}
                    {game.explanation.trim().length > 0 ? (
                      <section className="flex min-w-0 flex-col gap-2">
                        <h3 className="font-hand text-sm font-bold text-muted-foreground">
                          {playerCopy.conceptTitle}
                        </h3>
                        <p className="min-w-0 whitespace-pre-wrap text-sm leading-relaxed text-foreground wrap-break-word">
                          {game.explanation}
                        </p>
                      </section>
                    ) : null}
                  </div>
                </div>
              </section>
            </div>
          ) : null}

          {changesOpen ? (
            <div className="absolute inset-0 z-overlay flex justify-end">
              <button
                type="button"
                tabIndex={-1}
                aria-label={playerCopy.panelClose}
                className="absolute inset-0 cursor-default bg-ink-shadow/35 backdrop-blur-[1px] animate-in fade-in duration-150 motion-reduce:animate-none"
                onClick={closeChanges}
              />
              <section
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${changesId}-title`}
                data-slot="game-request-changes"
                className="relative z-dialog flex h-full w-full max-w-md min-w-0 flex-col border-l-2 border-foreground/80 bg-paper shadow-soft animate-in slide-in-from-right-2 duration-200 motion-reduce:animate-none"
              >
                <header className="flex shrink-0 items-center gap-2 border-b border-rule/70 px-4 py-3">
                  <span
                    aria-hidden="true"
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg border-2 border-foreground/80 bg-hl-3 text-hl-ink"
                  >
                    <WandSparklesIcon className="size-4" />
                  </span>
                  <h2
                    id={`${changesId}-title`}
                    className="min-w-0 flex-1 font-display text-lg leading-tight text-foreground"
                  >
                    {playerCopy.changesTitle}
                  </h2>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-lg"
                    className="size-11 shrink-0"
                    aria-label={playerCopy.panelClose}
                    autoFocus
                    onClick={closeChanges}
                  >
                    <XIcon aria-hidden="true" />
                  </Button>
                </header>
                <form
                  className="flex min-h-0 flex-1 flex-col"
                  onSubmit={handleRevise}
                >
                  <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                    <div className="flex min-w-0 flex-col gap-4">
                      <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                        {playerCopy.changesDescription}
                      </p>
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <label
                            htmlFor={changesId}
                            className="min-w-0 text-sm font-medium text-foreground"
                          >
                            {playerCopy.requestChanges}
                          </label>
                          <span
                            className="shrink-0 text-xs tabular-nums text-muted-foreground"
                            aria-hidden="true"
                          >
                            {changeText.length}/{LIMITS.studioPromptChars}
                          </span>
                        </div>
                        <Textarea
                          id={changesId}
                          value={changeText}
                          onChange={(event) => {
                            setChangeText(event.target.value.slice(0, LIMITS.studioPromptChars))
                            if (changeError) setChangeError(null)
                          }}
                          maxLength={LIMITS.studioPromptChars}
                          rows={4}
                          placeholder={playerCopy.changesPlaceholder}
                          disabled={changing}
                          aria-describedby={changeHintId}
                          aria-invalid={Boolean(changeError)}
                          className="min-h-28 text-base"
                        />
                        <p id={changeHintId} className="font-hand text-xs text-muted-foreground">
                          {playerCopy.changesHint.replace('{max}', String(LIMITS.studioPromptChars))}
                        </p>
                      </div>
                      <div className="flex min-w-0 flex-col gap-1.5">
                        <span className="text-sm font-medium text-foreground">
                          {copy.studio.models.label}
                        </span>
                        <ChoiceGroup
                          value={changeModel}
                          onChange={setChangeModel}
                          options={modelOptions}
                          ariaLabel={copy.studio.models.aria}
                          layout="chips"
                          className="w-full"
                        />
                        <span className="font-hand text-xs text-muted-foreground">
                          {copy.studio.models.options[changeModel].description}
                        </span>
                      </div>
                      {changeError ? (
                        <p
                          role="alert"
                          className="min-w-0 rounded-md border border-destructive/50 bg-destructive/10 px-3 py-2 text-sm font-medium text-destructive wrap-break-word"
                        >
                          {changeError}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 border-t border-rule/70 bg-popover/60 px-4 py-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] sm:flex-row sm:justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11"
                      disabled={false}
                      onClick={closeChanges}
                    >
                      {commonCopy.cancel}
                    </Button>
                    <Button type="submit" className="min-h-11" disabled={changing}>
                      {changing ? (
                        <LoaderCircleIcon
                          aria-hidden="true"
                          className="animate-spin motion-reduce:animate-none"
                        />
                      ) : null}
                      {changing ? playerCopy.changesSaving : playerCopy.changesSubmit}
                    </Button>
                  </div>
                </form>
              </section>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  )
}

export default GamePlayer
