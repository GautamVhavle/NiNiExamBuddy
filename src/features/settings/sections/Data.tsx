// Data.tsx, Settings › Data & privacy (Task 8.3): storage meter, export /
// import backup, privacy explainer and the bordered "Khatra zone" with
// delete-all chats / docs / memories and the typed-confirm "haan pakka" wipe.
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import {
  AlertTriangleIcon,
  DatabaseIcon,
  DownloadIcon,
  LockIcon,
  RefreshCwIcon,
  ShieldIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { localDateStamp } from '@/lib/utils'
import { scopedKey } from '@/lib/user-scope'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { ItemGroup } from '@/components/ui/item'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { copy, pickLine } from '@/copy'
import { DataError, exportAll, importAll, storageHealth, wipeAll } from '@/lib/db'
import { reconcileOnboarding } from '@/features/soul/onboarding-gate'
import type { StorageHealth } from '@/lib/db'
import { deleteAllDocs } from '@/lib/repos/docs'
import { deleteAllMemories, useMemories } from '@/lib/repos/memories'
import { deleteAllThreads } from '@/lib/repos/threads'
import { clearQuizDrafts } from '@/features/quiz/draft'
import { clearStreakSnapshot, resetProgressClaims } from '@/features/progress/record'
import { useSettings } from '@/stores/settings'
import { ConfirmDialog } from '../ConfirmDialog'
import { useSavedFlash } from '../SavedNotice'

type ConfirmAction = 'chats' | 'docs' | 'memories' | 'everything'

type StorageState = {
  status: 'loading' | 'ready' | 'error'
  usage: number | null
  quota: number | null
  health: StorageHealth | null
}

const INTRO_CARD_KEY = 'nini:onboarding-intro-card-dismissed'

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return `0 ${copy.settings.data.byteUnits[1]}`
  const units = copy.settings.data.byteUnits
  let value = bytes
  let index = 0
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024
    index += 1
  }
  const rounded = value >= 10 || index === 0 ? Math.round(value) : Math.round(value * 10) / 10
  return `${rounded} ${units[index]}`
}

export default function DataSection() {
  const section = copy.settings.data
  const helpers = copy.settings.helpers
  const flash = useSavedFlash()
  const memories = useMemories()
  const memoryCount = memories.length
  const confirmInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [storage, setStorage] = useState<StorageState>({
    status: 'loading',
    usage: null,
    quota: null,
    health: null,
  })
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [confirmText, setConfirmText] = useState('')

  const refreshStorage = useCallback(async () => {
    setStorage((previous) => ({
      ...previous,
      status: previous.status === 'ready' ? 'ready' : 'loading',
    }))
    try {
      const health = await storageHealth()
      let usage: number | null = null
      let quota: number | null = null
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.storage?.estimate === 'function') {
          const estimate = await navigator.storage.estimate()
          if (typeof estimate.usage === 'number') usage = estimate.usage
          if (typeof estimate.quota === 'number') quota = estimate.quota
        }
      } catch {
        // Storage estimates are best-effort.
      }
      setStorage({ status: 'ready', usage, quota, health })
    } catch {
      setStorage({ status: 'error', usage: null, quota: null, health: null })
    }
  }, [])

  useEffect(() => {
    void refreshStorage()
  }, [refreshStorage])

  const handleExport = () => {
    if (exporting) return
    setExporting(true)
    void (async () => {
      try {
        const blob = await exportAll()
        const url = URL.createObjectURL(blob)
        const anchor = document.createElement('a')
        anchor.href = url
        anchor.download = `nini-backup-${localDateStamp()}.json`
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
        URL.revokeObjectURL(url)
        toast.success(section.exportDone)
      } catch (error) {
        toast.error(error instanceof DataError ? error.message : section.exportFailed)
      } finally {
        setExporting(false)
      }
    })()
  }

  const handleImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file || importing) return
    setImporting(true)
    void (async () => {
      try {
        const summary = await importAll(file)
        // A restored soul means the intro already happened on the other device.
        await reconcileOnboarding().catch(() => undefined)
        toast.success(
          section.importDone
            .replace('{threads}', String(summary.counts.threads))
            .replace('{docs}', String(summary.counts.docs))
            .replace('{memories}', String(summary.counts.memories)),
        )
        await refreshStorage()
      } catch (error) {
        toast.error(error instanceof DataError ? error.message : section.importFailed)
      } finally {
        setImporting(false)
      }
    })()
  }

  const closeConfirm = () => {
    setConfirmAction(null)
    setConfirmText('')
  }

  const handleDeleteChats = async () => {
    try {
      const count = await deleteAllThreads()
      if (count === null) {
        toast.error(section.deleteChatsFailed)
        return
      }
      closeConfirm()
      await refreshStorage()
      flash()
      toast.success(section.deleteChatsDone)
    } catch {
      toast.error(section.deleteChatsFailed)
    }
  }

  const handleDeleteDocs = async () => {
    try {
      const count = await deleteAllDocs()
      if (count === null) {
        toast.error(section.deleteDocsFailed)
        return
      }
      closeConfirm()
      await refreshStorage()
      flash()
      toast.success(section.deleteDocsDone)
    } catch {
      toast.error(section.deleteDocsFailed)
    }
  }

  const handleDeleteMemories = async () => {
    try {
      const count = await deleteAllMemories()
      if (count === null) {
        toast.error(section.deleteMemoriesFailed)
        return
      }
      closeConfirm()
      await refreshStorage()
      flash()
      toast.success(section.deleteMemoriesDone)
    } catch {
      toast.error(section.deleteMemoriesFailed)
    }
  }

  const phrase = section.deleteEverythingPhrase.trim().toLowerCase()
  const typedMatches = confirmText.trim().toLowerCase() === phrase
  const typedMismatch = confirmText.length > 0 && !typedMatches

  const handleWipeEverything = async () => {
    if (!typedMatches) return
    try {
      const previousOnboarding = useSettings.getState().onboarding
      const wiped = await wipeAll()
      if (!wiped) {
        toast.error(section.deleteEverythingFailed)
        return
      }
      const settings = useSettings.getState()
      settings.reset()
      // Keep the app on the in-app empty state after a wipe (never trap a
      // restored backup behind the first-run onboarding redirect).
      settings.set({ onboarding: previousOnboarding === 'pending' ? 'skipped' : previousOnboarding })
      try {
        window.localStorage.removeItem(scopedKey(INTRO_CARD_KEY))
      } catch {
        // localStorage can be blocked in private windows.
      }
      resetProgressClaims()
      clearStreakSnapshot()
      clearQuizDrafts()
      closeConfirm()
      await refreshStorage()
      toast.success(section.deleteEverythingDone)
    } catch {
      toast.error(section.deleteEverythingFailed)
    }
  }

  const percent =
    storage.usage !== null && storage.quota !== null && storage.quota > 0
      ? Math.min(100, Math.round((storage.usage / storage.quota) * 100))
      : null

  const healthNote =
    storage.health === 'nearly-full'
      ? section.storageNearlyFull
      : storage.health === 'unavailable'
        ? section.storageBlocked
        : null

  const confirmConfig =
    confirmAction === 'chats'
      ? {
          title: section.deleteChatsConfirmTitle,
          description: section.deleteChatsConfirmDescription,
          confirmLabel: section.deleteChatsConfirm,
          confirmDisabled: false,
          onConfirm: handleDeleteChats,
        }
      : confirmAction === 'docs'
        ? {
            title: section.deleteDocsConfirmTitle,
            description: section.deleteDocsConfirmDescription,
            confirmLabel: section.deleteDocsConfirm,
            confirmDisabled: false,
            onConfirm: handleDeleteDocs,
          }
        : confirmAction === 'memories'
          ? {
              title: section.deleteMemoriesConfirmTitle,
              description: section.deleteMemoriesConfirmDescription.replace(
                '{count}',
                String(memoryCount),
              ),
              confirmLabel: section.deleteMemoriesConfirm,
              confirmDisabled: false,
              onConfirm: handleDeleteMemories,
            }
          : confirmAction === 'everything'
            ? {
                title: section.deleteEverythingConfirmTitle,
                description: section.deleteEverythingConfirmDescription,
                confirmLabel: section.deleteEverythingConfirm,
                confirmDisabled: !typedMatches,
                onConfirm: handleWipeEverything,
              }
            : null

  return (
    <>
      <PageSection
        eyebrow={section.eyebrow}
        title={section.title}
        description={section.description}
        className="gap-5"
      >
        <div
          data-slot="storage-meter"
          className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4"
        >
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-2">
              <DatabaseIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
              <div className="flex min-w-0 flex-col gap-0.5">
                <h3 className="min-w-0 font-medium text-foreground">{section.storageTitle}</h3>
                <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
                  {section.storageHelper}
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              className="size-11 shrink-0 text-muted-foreground"
              aria-label={section.storageRefreshAria}
              disabled={storage.status === 'loading'}
              onClick={() => void refreshStorage()}
            >
              <RefreshCwIcon aria-hidden="true" />
            </Button>
          </div>

          {storage.status === 'loading' ? (
            <div
              role="status"
              aria-busy="true"
              aria-label={copy.empty.loading.skeletonAria}
              className="flex min-w-0 flex-col gap-2"
            >
              <Skeleton className="h-2 w-full" />
              <Skeleton className="h-4 w-40" />
            </div>
          ) : storage.status === 'error' ? (
            <p className="min-w-0 text-sm text-destructive wrap-break-word">
              {section.storageLoadFailed}
            </p>
          ) : storage.usage !== null && storage.quota !== null && storage.quota > 0 ? (
            <div className="flex min-w-0 flex-col gap-1.5">
              <Progress
                value={percent ?? 0}
                aria-label={section.storageUsed
                  .replace('{used}', formatBytes(storage.usage))
                  .replace('{total}', formatBytes(storage.quota))}
                className="w-full gap-0"
              />
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                <span className="font-mono">
                  {section.storageUsed
                    .replace('{used}', formatBytes(storage.usage))
                    .replace('{total}', formatBytes(storage.quota))}
                </span>
                {percent !== null ? (
                  <span>{section.storagePercent.replace('{percent}', String(percent))}</span>
                ) : null}
              </div>
            </div>
          ) : (
            <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
              {section.storageUnavailable}
            </p>
          )}

          {healthNote ? (
            <p
              className={cn(
                'min-w-0 rounded-lg border px-3 py-2 text-xs leading-relaxed wrap-break-word',
                storage.health === 'unavailable'
                  ? 'border-destructive/60 bg-destructive/10 text-foreground'
                  : 'border-warning/60 bg-warning/10 text-foreground',
              )}
            >
              {healthNote}
            </p>
          ) : null}
        </div>

        <ItemGroup className="gap-2.5">
          <SettingRow
            icon={<DownloadIcon />}
            title={section.exportTitle}
            description={section.exportHelper}
            actions={
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={exporting}
                onClick={handleExport}
              >
                {exporting ? (
                  <Spinner aria-hidden="true" />
                ) : (
                  <DownloadIcon data-icon="inline-start" aria-hidden="true" />
                )}
                {exporting ? section.exporting : section.exportButton}
              </Button>
            }
          />
          <SettingRow
            icon={<UploadIcon />}
            title={section.importTitle}
            description={section.importHelper}
            actions={
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="sr-only"
                  tabIndex={-1}
                  aria-hidden="true"
                  data-slot="settings-import-input"
                  onChange={handleImportFile}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={importing}
                  aria-label={section.importInputLabel}
                  onClick={() => fileInputRef.current?.click()}
                >
                  {importing ? (
                    <Spinner aria-hidden="true" />
                  ) : (
                    <UploadIcon data-icon="inline-start" aria-hidden="true" />
                  )}
                  {importing ? section.importing : section.importButton}
                </Button>
              </>
            }
          />
        </ItemGroup>
      </PageSection>

      <PageSection
        title={
          <span className="inline-flex min-w-0 items-center gap-2">
            <ShieldIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 wrap-break-word">{section.privacyTitle}</span>
          </span>
        }
      >
        <div className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
          <p className="flex min-w-0 items-start gap-2 text-sm font-medium text-foreground">
            <LockIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <span className="min-w-0 wrap-break-word">{section.privacyLead}</span>
          </p>
          <ul className="flex min-w-0 list-disc flex-col gap-1.5 pl-5 text-sm leading-relaxed text-muted-foreground">
            {section.privacyPoints.map((point) => (
              <li key={point} className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">
                {point}
              </li>
            ))}
          </ul>
          <p className="min-w-0 font-hand text-sm font-bold text-muted-foreground wrap-break-word">
            {section.privacyFoot}
          </p>
        </div>
      </PageSection>

      <PageSection
        title={
          <span className="inline-flex min-w-0 items-center gap-2">
            <AlertTriangleIcon aria-hidden="true" className="size-5 shrink-0 text-destructive" />
            <span className="min-w-0 wrap-break-word">{section.khatraZoneTitle}</span>
          </span>
        }
        description={section.khatraZoneDescription}
        className="rounded-xl border-2 border-destructive/60 bg-destructive/5 p-4"
      >
        <ItemGroup>
          <SettingRow
            title={section.deleteChatsTitle}
            description={section.deleteChatsHelper}
            actions={
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                onClick={() => setConfirmAction('chats')}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {section.deleteChatsButton}
              </Button>
            }
          />
          <SettingRow
            title={section.deleteDocsTitle}
            description={section.deleteDocsHelper}
            actions={
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                onClick={() => setConfirmAction('docs')}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {section.deleteDocsButton}
              </Button>
            }
          />
          <SettingRow
            title={section.deleteMemoriesTitle}
            description={section.deleteMemoriesHelper}
            actions={
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                onClick={() => setConfirmAction('memories')}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {section.deleteMemoriesButton}
              </Button>
            }
          />
          <SettingRow
            title={section.deleteEverythingTitle}
            description={pickLine(helpers.deleteEverything, 'settings-delete-everything')}
            actions={
              <Button
                type="button"
                variant="destructive"
                className="min-h-11"
                onClick={() => {
                  setConfirmText('')
                  setConfirmAction('everything')
                }}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                {section.deleteEverythingButton}
              </Button>
            }
          />
        </ItemGroup>
      </PageSection>

      <ConfirmDialog
        open={confirmConfig !== null}
        onOpenChange={(open) => {
          if (!open) closeConfirm()
        }}
        title={confirmConfig?.title ?? ''}
        description={confirmConfig?.description ?? ''}
        confirmLabel={confirmConfig?.confirmLabel ?? ''}
        confirmDisabled={confirmConfig?.confirmDisabled ?? false}
        onConfirm={confirmConfig?.onConfirm ?? (() => undefined)}
      >
        {confirmAction === 'everything' ? (
          <Field data-invalid={typedMismatch ? true : undefined} className="min-w-0 gap-1.5">
            <FieldLabel htmlFor={confirmInputId}>{section.deleteEverythingTypedLabel}</FieldLabel>
            <Input
              id={confirmInputId}
              value={confirmText}
              placeholder={section.deleteEverythingTypedPlaceholder}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-invalid={typedMismatch ? true : undefined}
              onChange={(event) => setConfirmText(event.target.value)}
            />
            {typedMismatch ? (
              <FieldError>{section.deleteEverythingMismatch}</FieldError>
            ) : (
              <FieldDescription>
                {pickLine(helpers.deleteConfirmHint, 'settings-delete-confirm')}
              </FieldDescription>
            )}
          </Field>
        ) : null}
      </ConfirmDialog>
    </>
  )
}
