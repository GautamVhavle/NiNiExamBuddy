// Mic.tsx, Settings › Mic: reveals the on-device speech model, download
// progress, GPU/CPU backend, load/unload and cached-model deletion.
import { useEffect, useState } from 'react'
import { DownloadIcon, MicIcon, PowerIcon, Trash2Icon } from 'lucide-react'
import { toast } from 'sonner'
import { PageSection } from '@/components/layout/PageSection'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { cancelModelDownload, refreshModelCacheState } from '@/features/mic/engine'
import {
  deleteDownloadedMicModel,
  downloadAndLoadMic,
  unloadMic,
} from '@/features/mic/dictation'
import {
  MIC_BACKEND_LABELS,
  MIC_MODEL_APPROX_BYTES,
  MIC_MODEL_SIZE_LABEL,
  formatBytes,
  formatRate,
} from '@/features/mic/model'
import { useMic } from '@/features/mic/micStore'
import { ConfirmDialog } from '../ConfirmDialog'

type BusyAction = 'load' | 'unload' | 'delete' | null

export default function MicSection() {
  const section = copy.mic.settings
  const engineStatus = useMic((state) => state.engineStatus)
  const stage = useMic((state) => state.stage)
  const progress = useMic((state) => state.progress)
  const downloadedBytes = useMic((state) => state.downloadedBytes)
  const totalBytes = useMic((state) => state.totalBytes)
  const rateBytesPerSec = useMic((state) => state.rateBytesPerSec)
  const backend = useMic((state) => state.backend)
  const cached = useMic((state) => state.cached)
  const error = useMic((state) => state.error)
  const [busy, setBusy] = useState<BusyAction>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  useEffect(() => {
    void refreshModelCacheState()
  }, [])

  const downloading = engineStatus === 'downloading'
  const loading = engineStatus === 'loading' || engineStatus === 'warming'
  const loaded = engineStatus === 'ready'
  const progressPercent =
    progress === null ? null : Math.max(0, Math.min(100, Math.round(progress * 100)))
  const total = totalBytes || MIC_MODEL_APPROX_BYTES
  const progressDetail = section.progressDetail
    .replace('{done}', formatBytes(downloadedBytes))
    .replace('{total}', formatBytes(total))
    .replace('{rate}', formatRate(rateBytesPerSec))
  const statusText = downloading
    ? section.status.downloading
    : engineStatus === 'loading'
      ? section.status.loading
      : engineStatus === 'warming'
        ? section.status.warming
        : loaded
          ? section.status.ready
          : cached
            ? section.status.cached
            : section.status.idle
  const backendLabel = backend ? MIC_BACKEND_LABELS[backend] : 'WebGPU / WebGL / CPU'

  const handleLoad = async () => {
    if (busy) return
    setBusy('load')
    const ok = await downloadAndLoadMic()
    setBusy(null)
    if (ok) toast.success(copy.mic.toasts.loaded)
  }

  const handleUnload = async () => {
    if (busy) return
    setBusy('unload')
    const ok = await unloadMic()
    setBusy(null)
    if (ok) toast.success(copy.mic.toasts.unloaded)
  }

  const handleDelete = async () => {
    if (busy) return
    setBusy('delete')
    const ok = await deleteDownloadedMicModel()
    setBusy(null)
    if (ok) {
      toast.success(copy.mic.toasts.deleted)
      setDeleteOpen(false)
    }
  }

  return (
    <>
      <PageSection
        eyebrow={section.eyebrow}
        title={section.title}
        description={section.description}
        className="gap-5"
      >
        <section
          data-slot="mic-settings-card"
          data-engine-status={engineStatus}
          className="flex min-w-0 flex-col gap-4 rounded-xl border-2 border-foreground/80 bg-paper p-4 text-foreground shadow-ink"
        >
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden="true"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-foreground/80 bg-hl-2 text-hl-ink shadow-ink"
            >
              <MicIcon className="size-5" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 className="min-w-0 font-display text-lg leading-tight wrap-break-word">
                  {section.modelTitle}
                </h2>
                <Badge variant="secondary" className="shrink-0">
                  {section.modelBadge}
                </Badge>
              </div>
              <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
                {section.modelDescription}
              </p>
            </div>
          </div>

          <dl className="grid min-w-0 gap-2 text-xs sm:grid-cols-2">
            <div className="min-w-0 rounded-lg border border-border bg-card/50 px-3 py-2">
              <dt className="font-hand font-bold text-muted-foreground">
                {copy.mic.settings.statusLabel}
              </dt>
              <dd className="mt-0.5 flex min-w-0 items-center gap-1.5 font-medium text-foreground wrap-break-word">
                {downloading || loading ? (
                  <Spinner className="size-3.5 shrink-0" aria-hidden="true" />
                ) : null}
                {statusText}
              </dd>
            </div>
            <div className="min-w-0 rounded-lg border border-border bg-card/50 px-3 py-2">
              <dt className="font-hand font-bold text-muted-foreground">
                {section.metaSize.replace('{size}', MIC_MODEL_SIZE_LABEL)}
              </dt>
              <dd className="mt-0.5 min-w-0 font-medium text-foreground wrap-break-word">
                {section.metaBackend.replace('{backend}', backendLabel)}
              </dd>
            </div>
            <div className="min-w-0 rounded-lg border border-dashed border-foreground/30 bg-card/30 px-3 py-2 sm:col-span-2">
              <p className="min-w-0 text-muted-foreground wrap-break-word">
                {section.metaLanguage}
              </p>
              <p className="mt-1 min-w-0 text-muted-foreground wrap-break-word">
                {section.metaLicense}
              </p>
            </div>
          </dl>

          {downloading || loading ? (
            <div
              data-slot="mic-settings-progress"
              className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-card/50 p-3"
            >
              <div className="flex min-w-0 items-center justify-between gap-2 text-xs">
                <span className="min-w-0 font-hand font-bold text-foreground wrap-break-word">
                  {downloading ? section.progressLabel : statusText}
                </span>
                {progressPercent !== null ? (
                  <span className="shrink-0 font-mono font-bold tabular-nums">
                    {progressPercent}%
                  </span>
                ) : null}
              </div>
              {progressPercent !== null ? (
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={progressPercent}
                  aria-label={section.progressLabel}
                  className="h-2 w-full overflow-hidden rounded-full border border-foreground/30 bg-paper"
                >
                  <div
                    className="h-full bg-primary transition-[width] duration-150 ease-out motion-reduce:transition-none"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              ) : null}
              <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
                {downloading
                  ? progressDetail
                  : stage === 'cache'
                    ? copy.mic.cacheHover
                    : section.progressPreparing}
              </p>
              {downloading ? (
                <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
                  {section.busyHint}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="flex min-w-0 flex-wrap items-center gap-2">
            {downloading ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-4 whitespace-normal"
                onClick={cancelModelDownload}
              >
                {section.cancelButton}
              </Button>
            ) : loading ? (
              <Button type="button" className="min-h-11 px-4" disabled>
                <Spinner data-icon="inline-start" aria-hidden="true" />
                {statusText}
              </Button>
            ) : loaded ? (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 px-4 whitespace-normal"
                disabled={busy !== null}
                aria-busy={busy === 'unload' || undefined}
                onClick={() => void handleUnload()}
              >
                {busy === 'unload' ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <PowerIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {section.unloadButton}
              </Button>
            ) : (
              <Button
                type="button"
                className="min-h-11 px-4 whitespace-normal"
                disabled={busy !== null}
                aria-busy={busy === 'load' || undefined}
                onClick={() => void handleLoad()}
              >
                {busy === 'load' ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {cached ? section.loadButton : section.downloadButton}
              </Button>
            )}

            {cached || loaded ? (
              <Button
                type="button"
                variant="destructive"
                className="min-h-11 px-4 whitespace-normal"
                disabled={busy !== null || downloading || loading}
                aria-busy={busy === 'delete' || undefined}
                onClick={() => setDeleteOpen(true)}
              >
                {busy === 'delete' ? (
                  <Spinner data-icon="inline-start" aria-hidden="true" />
                ) : (
                  <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                )}
                {section.deleteButton}
              </Button>
            ) : null}
          </div>

          {loaded ? (
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {section.loadedHint}
            </p>
          ) : null}
          {cached || loaded ? (
            <p className="min-w-0 font-hand text-xs leading-snug text-muted-foreground wrap-break-word">
              {section.deleteHint}
            </p>
          ) : null}
          {error ? (
            <p
              role="alert"
              className="min-w-0 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive wrap-break-word"
            >
              {error}
            </p>
          ) : null}

          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 border-t-2 border-dashed border-foreground/20 pt-3 text-xs">
            <a
              href="https://github.com/unvop/phonon-2-web"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              {section.sourceGithub}
            </a>
            <a
              href="https://huggingface.co/FermionResearch/Phonon-2"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              {section.sourceModel}
            </a>
          </div>
        </section>

        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {section.privacyNote}
        </p>
      </PageSection>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => {
          if (busy !== 'delete') setDeleteOpen(open)
        }}
        title={section.deleteTitle}
        description={section.deleteDescription.replace('{size}', MIC_MODEL_SIZE_LABEL)}
        confirmLabel={section.deleteConfirm}
        cancelLabel={section.deleteCancel}
        onConfirm={handleDelete}
      />
    </>
  )
}
