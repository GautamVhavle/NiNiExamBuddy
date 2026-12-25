// Data.tsx, Settings › Data & privacy (Task 8.3, paper cards in Task 10.5):
// "Teri desk ki jagah" storage meter, backup card, import card + receipt,
// privacy card with "Data ka rasta" and the Khatra zone with the typed-confirm
// "haan pakka" wipe. Dexie, export/import/wipe semantics and toasts unchanged.
import { useCallback, useEffect, useId, useState } from 'react'
import type { ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { ShieldIcon } from 'lucide-react'
import { toast } from 'sonner'
import { scopedKey } from '@/lib/user-scope'
import { downloadBlob } from '@/lib/download'
import { localDateStamp } from '@/lib/utils'
import { PageSection } from '@/components/layout/PageSection'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { copy, pickLine } from '@/copy'
import { DataError, exportAll, importAll, storageHealth, wipeAll } from '@/lib/db'
import type { ImportSummary, StorageHealth } from '@/lib/db'
import { reconcileOnboarding } from '@/features/soul/onboarding-gate'
import { deleteAllDocs } from '@/lib/repos/docs'
import { deleteAllMemories, useMemories } from '@/lib/repos/memories'
import { deleteAllThreads } from '@/lib/repos/threads'
import { clearQuizDrafts } from '@/features/quiz/draft'
import { clearStreakSnapshot, resetProgressClaims } from '@/features/progress/record'
import { useSettings } from '@/stores/settings'
import { ConfirmDialog } from '../ConfirmDialog'
import { useSavedFlash } from '../SavedNotice'
import {
  BackupCard,
  ImportCard,
  KhatraZoneCard,
  PrivacyCard,
  StorageMeterCard,
} from '../data-parts'

type ConfirmAction = 'chats' | 'docs' | 'memories' | 'everything'

type StorageState = {
  status: 'loading' | 'ready' | 'error'
  usage: number | null
  quota: number | null
  health: StorageHealth | null
}

const INTRO_CARD_KEY = 'nini:onboarding-intro-card-dismissed'

async function readStorageState(): Promise<StorageState> {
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
    return { status: 'ready', usage, quota, health }
  } catch {
    return { status: 'error', usage: null, quota: null, health: null }
  }
}

export default function DataSection() {
  const navigate = useNavigate()
  const section = copy.settings.data
  const helpers = copy.settings.helpers
  const flash = useSavedFlash()
  const memories = useMemories()
  const memoryCount = memories.length
  const confirmInputId = useId()

  const [storage, setStorage] = useState<StorageState>({
    status: 'loading',
    usage: null,
    quota: null,
    health: null,
  })
  const [refreshing, setRefreshing] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importReceipt, setImportReceipt] = useState<ImportSummary | null>(null)
  const [confirmAction, setConfirmAction] = useState<ConfirmAction | null>(null)
  const [confirmText, setConfirmText] = useState('')

  const refreshStorage = useCallback(async () => {
    setRefreshing(true)
    setStorage((previous) => ({
      ...previous,
      status: previous.status === 'ready' ? 'ready' : 'loading',
    }))
    const next = await readStorageState()
    setStorage(next)
    setRefreshing(false)
  }, [])

  useEffect(() => {
    let active = true
    void readStorageState().then((next) => {
      if (active) setStorage(next)
    })
    return () => {
      active = false
    }
  }, [])

  const handleExport = () => {
    if (exporting) return
    setExporting(true)
    void (async () => {
      try {
        const blob = await exportAll()
        downloadBlob(blob, `nini-backup-${localDateStamp()}.json`)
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
    setImportReceipt(null)
    void (async () => {
      try {
        const summary = await importAll(file)
        // A restored soul means the intro already happened on the other device.
        const onboarding = await reconcileOnboarding().catch(() => 'pending' as const)
        setImportReceipt(summary)
        toast.success(
          section.importDone
            .replace('{threads}', String(summary.counts.threads))
            .replace('{docs}', String(summary.counts.docs))
            .replace('{memories}', String(summary.counts.memories)),
        )
        await refreshStorage()
        if (onboarding !== 'done') navigate('/welcome', { replace: true })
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
      const wiped = await wipeAll()
      if (!wiped) {
        toast.error(section.deleteEverythingFailed)
        return
      }
      // A full wipe removes the soul too, so onboarding becomes mandatory again.
      useSettings.getState().reset()
      try {
        window.localStorage.removeItem(scopedKey(INTRO_CARD_KEY))
      } catch {
        // localStorage can be blocked in private windows.
      }
      resetProgressClaims()
      clearStreakSnapshot()
      clearQuizDrafts()
      setImportReceipt(null)
      closeConfirm()
      await refreshStorage()
      toast.success(section.deleteEverythingDone)
      // The soul was wiped with everything else: onboarding is mandatory again.
      navigate('/welcome', { replace: true })
    } catch {
      toast.error(section.deleteEverythingFailed)
    }
  }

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
        <StorageMeterCard
          status={storage.status}
          usage={storage.usage}
          quota={storage.quota}
          health={storage.health}
          refreshing={refreshing}
          onRefresh={() => void refreshStorage()}
        />
        <BackupCard exporting={exporting} onExport={handleExport} />
        <ImportCard
          importing={importing}
          onFileChange={handleImportFile}
          receipt={importReceipt}
        />
      </PageSection>

      <PageSection
        title={
          <span className="inline-flex min-w-0 items-center gap-2">
            <ShieldIcon aria-hidden="true" className="size-5 shrink-0 text-primary" />
            <span className="min-w-0 wrap-break-word">{section.privacyTitle}</span>
          </span>
        }
        className="gap-5"
      >
        <PrivacyCard />
      </PageSection>

      <KhatraZoneCard
        exporting={exporting}
        onBackupFirst={handleExport}
        onDeleteChats={() => setConfirmAction('chats')}
        onDeleteDocs={() => setConfirmAction('docs')}
        onDeleteMemories={() => setConfirmAction('memories')}
        onDeleteEverything={() => {
          setConfirmText('')
          setConfirmAction('everything')
        }}
      />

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
