// data-parts.tsx, presentational paper cards for Settings › Data & privacy
// (Task 10.5): "Teri desk ki jagah" storage meter, backup card, import card +
// receipt, privacy card with the "Data ka rasta" strip and the Khatra zone
// paper card with a red margin. State, Dexie calls and toasts live in
// `sections/Data.tsx`; the kitchen sink renders these same cards with samples.
import { useId, useRef } from 'react'
import type { ChangeEvent } from 'react'
import { motion } from 'motion/react'
import {
  AlertTriangleIcon,
  ArrowDownIcon,
  ArrowRightIcon,
  CheckIcon,
  DatabaseIcon,
  DownloadIcon,
  LockIcon,
  RefreshCwIcon,
  ShieldCheckIcon,
  Trash2Icon,
  UploadIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { SettingRow } from '@/components/layout/SettingRow'
import { Button } from '@/components/ui/button'
import { ItemGroup } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { copy, pickLine } from '@/copy'
import type { ImportSummary, StorageHealth } from '@/lib/db'
import { duration, ease, useMotionPrefs } from '@/lib/motion'

export type StorageMeterStatus = 'loading' | 'ready' | 'error'

export type StorageTone = 'success' | 'warning' | 'destructive'

const SEGMENTS = 12

const TONE_FILL: Record<StorageTone, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
}

const TONE_TEXT: Record<StorageTone, string> = {
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
}

const PAPER_CARD_CLASS =
  'relative min-w-0 rounded-xl border-2 border-foreground/80 bg-paper p-4 text-foreground shadow-ink'

const ICON_TILE_CLASS =
  'flex size-8 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 shadow-ink'

// Container-driven Khatra rows: stack on narrow cards (including the 320 px
// kitchen-sink frame at desktop viewport) and go row-shaped from 28rem.
const KHATRA_ROW_CLASS =
  'border-foreground/25 bg-paper sm:flex-wrap sm:items-start @md:flex-nowrap @md:items-center'
const KHATRA_ACTIONS_CLASS =
  'ml-0 w-full flex-wrap justify-start sm:ml-0 sm:w-full sm:justify-start sm:self-start @md:ml-auto @md:w-auto @md:justify-end @md:self-center'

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

/** Role-based storage colour: healthy, getting tight or nearly out of room. */
function storageTone(health: StorageHealth | null, percent: number | null): StorageTone {
  if (health === 'unavailable') return 'destructive'
  if (health === 'nearly-full') return 'warning'
  if (percent !== null && percent >= 90) return 'destructive'
  if (percent !== null && percent >= 70) return 'warning'
  return 'success'
}

function storageStatusLabel(health: StorageHealth | null, tone: StorageTone): string {
  const section = copy.settings.data
  if (health === 'unavailable') return section.storageStatusBlocked
  if (health === 'nearly-full') return section.storageStatusWarning
  if (tone === 'destructive') return section.storageStatusDanger
  if (tone === 'warning') return section.storageStatusWarning
  return section.storageOk
}

export type StorageMeterCardProps = {
  status: StorageMeterStatus
  usage: number | null
  quota: number | null
  health: StorageHealth | null
  refreshing?: boolean
  onRefresh: () => void
  className?: string
}

/** "Teri desk ki jagah": segmented paper bar, used / total / free and refresh state. */
export function StorageMeterCard({
  status,
  usage,
  quota,
  health,
  refreshing = false,
  onRefresh,
  className,
}: StorageMeterCardProps) {
  const section = copy.settings.data
  const percent =
    usage !== null && quota !== null && quota > 0
      ? Math.min(100, Math.round((usage / quota) * 100))
      : null
  const tone = storageTone(health, percent)
  const filled = percent === null ? 0 : Math.min(SEGMENTS, Math.ceil((percent / 100) * SEGMENTS))
  const used = usage !== null ? formatBytes(usage) : null
  const total = quota !== null ? formatBytes(quota) : null
  const free = usage !== null && quota !== null && quota > usage ? formatBytes(quota - usage) : null
  const busy = refreshing || status === 'loading'
  const healthNote =
    health === 'nearly-full'
      ? section.storageNearlyFull
      : health === 'unavailable'
        ? section.storageBlocked
        : null

  return (
    <div
      data-slot="storage-meter"
      data-tone={tone}
      className={cn(PAPER_CARD_CLASS, '@container flex flex-col gap-3', className)}
    >
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span aria-hidden="true" className={cn(ICON_TILE_CLASS, 'bg-hl-1 text-hl-ink')}>
            <DatabaseIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h3 className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
              {section.storageTitle}
            </h3>
            <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
              {section.storageHelper}
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 min-w-11 shrink-0 border-foreground/60 bg-paper text-foreground"
          aria-label={refreshing ? section.storageRefreshing : section.storageRefreshAria}
          aria-busy={busy}
          disabled={busy}
          data-slot="storage-refresh-button"
          onClick={onRefresh}
        >
          {refreshing ? (
            <Spinner aria-hidden="true" />
          ) : (
            <RefreshCwIcon aria-hidden="true" />
          )}
          <span className="max-sm:sr-only">
            {refreshing ? section.storageRefreshing : section.storageRefresh}
          </span>
        </Button>
      </div>

      {status === 'loading' ? (
        <div
          role="status"
          aria-busy="true"
          aria-label={copy.empty.loading.skeletonAria}
          className="flex min-w-0 flex-col gap-2"
        >
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="h-4 w-40" />
        </div>
      ) : status === 'error' ? (
        <p role="alert" className="min-w-0 text-sm font-medium text-destructive wrap-break-word">
          {section.storageLoadFailed}
        </p>
      ) : used !== null && total !== null && percent !== null ? (
        <div className="flex min-w-0 flex-col gap-2">
          <div
            role="progressbar"
            aria-label={section.storageMeterAria
              .replace('{used}', used)
              .replace('{total}', total)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-valuetext={section.storagePercent.replace('{percent}', String(percent))}
            className="flex min-w-0 gap-1 rounded-md border-2 border-foreground/80 bg-background p-1"
          >
            {Array.from({ length: SEGMENTS }, (_, index) => (
              <span
                key={index}
                aria-hidden="true"
                className={cn(
                  'h-2.5 flex-1 rounded-[2px] transition-colors motion-reduce:transition-none',
                  index < filled ? TONE_FILL[tone] : 'bg-muted',
                )}
              />
            ))}
          </div>
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="font-mono font-semibold text-foreground">
              {section.storageUsed.replace('{used}', used).replace('{total}', total)}
            </span>
            <span>{section.storagePercent.replace('{percent}', String(percent))}</span>
            {free !== null ? (
              <span>{section.storageFree.replace('{free}', free)}</span>
            ) : null}
          </div>
          <p
            role="status"
            aria-live="polite"
            className="flex min-w-0 items-center gap-1.5 text-xs font-semibold wrap-break-word"
          >
            <span
              aria-hidden="true"
              className={cn('size-2 shrink-0 rounded-full', TONE_FILL[tone])}
            />
            <span className={cn('min-w-0', TONE_TEXT[tone])}>
              {storageStatusLabel(health, tone)}
            </span>
          </p>
        </div>
      ) : (
        <p className="min-w-0 text-sm text-muted-foreground wrap-break-word">
          {section.storageUnavailable}
        </p>
      )}

      {healthNote ? (
        <p
          className={cn(
            'min-w-0 rounded-lg border px-3 py-2 text-xs leading-relaxed text-foreground wrap-break-word',
            health === 'unavailable'
              ? 'border-destructive/60 bg-destructive/10'
              : 'border-warning/60 bg-warning/10',
          )}
        >
          {healthNote}
        </p>
      ) : null}
    </div>
  )
}

export type BackupCardProps = {
  exporting: boolean
  onExport: () => void
  className?: string
}

/** Backup card: truthful category list, safety note and the primary download action. */
export function BackupCard({ exporting, onExport, className }: BackupCardProps) {
  const section = copy.settings.data
  return (
    <section
      data-slot="backup-card"
      className={cn(PAPER_CARD_CLASS, '@container flex flex-col gap-3', className)}
    >
      <header className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className={cn(ICON_TILE_CLASS, 'bg-hl-2 text-hl-ink')}>
          <DownloadIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
            {section.exportTitle}
          </h3>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {section.exportHelper}
          </p>
        </div>
      </header>

      <div className="min-w-0 rounded-lg border border-dashed border-foreground/40 bg-background/60 p-3">
        <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
          {section.exportIncludesTitle}
        </p>
        <ul className="mt-1.5 grid min-w-0 list-none gap-1.5 text-sm text-foreground @sm:grid-cols-2">
          {section.exportIncludes.map((item) => (
            <li key={item} className="flex min-w-0 items-start gap-1.5">
              <CheckIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-success" />
              <span className="min-w-0 wrap-break-word [overflow-wrap:anywhere]">{item}</span>
            </li>
          ))}
        </ul>
      </div>

      <ul className="flex min-w-0 list-none flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
        <li className="flex min-w-0 items-start gap-1.5">
          <ShieldCheckIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{section.exportSafeNote}</span>
        </li>
        <li className="flex min-w-0 items-start gap-1.5">
          <LockIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span className="min-w-0 wrap-break-word">{section.exportSettingsNote}</span>
        </li>
      </ul>

      <div className="flex min-w-0 justify-end">
        <Button
          type="button"
          variant="default"
          className="min-h-11 w-full sm:w-auto"
          disabled={exporting}
          aria-busy={exporting}
          data-slot="backup-export-button"
          onClick={onExport}
        >
          {exporting ? (
            <Spinner aria-hidden="true" />
          ) : (
            <DownloadIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {exporting ? section.exporting : section.exportButton}
        </Button>
      </div>
    </section>
  )
}

type ReceiptKey = keyof ImportSummary['counts']

const RECEIPT_ORDER: readonly ReceiptKey[] = [
  'threads',
  'messages',
  'notebooks',
  'docs',
  'chunks',
  'personas',
  'soul',
  'memories',
  'learnNotes',
  'quizzes',
  'concepts',
  'progress',
  'studioFolders',
  'games',
  'cheatsheets',
  'visuals',
  'flashcards',
]

export type ImportReceiptProps = {
  summary: ImportSummary | null
  className?: string
}

/** Receipt-like "Import ho gaya" summary built only from the real ImportSummary counts. */
export function ImportReceipt({ summary, className }: ImportReceiptProps) {
  const section = copy.settings.data
  const { reduced } = useMotionPrefs()
  if (!summary) return null
  const entries = RECEIPT_ORDER.map((key) => ({
    key,
    count: summary.counts[key],
    label: section.importReceiptLabels[key],
  })).filter((entry) => entry.count > 0)

  return (
    <motion.div
      data-slot="import-receipt"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: duration.base, ease: ease.out }}
      className={cn(
        'relative min-w-0 rounded-lg border-2 border-dashed border-foreground/60 bg-sticky px-3 py-3 text-foreground shadow-ink',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className="flex size-7 shrink-0 items-center justify-center rounded-md border-2 border-foreground/80 bg-hl-3 text-hl-ink shadow-ink"
        >
          <CheckIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
            {section.importReceiptTitle}
          </p>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {entries.length > 0 ? section.importReceiptNote : section.importReceiptEmpty}
          </p>
        </div>
      </div>
      {entries.length > 0 ? (
        <ul className="mt-2 flex min-w-0 list-none flex-wrap gap-1.5">
          {entries.map((entry) => (
            <li
              key={entry.key}
              data-slot="import-receipt-item"
              className="inline-flex min-w-0 items-baseline gap-1 rounded-md border border-foreground/30 bg-paper px-2 py-1 font-mono text-xs text-foreground"
            >
              <span className="font-bold">{entry.count}</span>
              <span className="min-w-0 wrap-break-word">{entry.label}</span>
            </li>
          ))}
        </ul>
      ) : null}
    </motion.div>
  )
}

export type ImportCardProps = {
  importing: boolean
  onFileChange: (event: ChangeEvent<HTMLInputElement>) => void
  receipt: ImportSummary | null
  className?: string
}

/** Import card: restyled hidden file input + button, existing helper and the receipt. */
export function ImportCard({ importing, onFileChange, receipt, className }: ImportCardProps) {
  const section = copy.settings.data
  const fileInputRef = useRef<HTMLInputElement>(null)
  return (
    <section
      data-slot="import-card"
      className={cn(PAPER_CARD_CLASS, '@container flex flex-col gap-3', className)}
    >
      <header className="flex min-w-0 items-start gap-2.5">
        <span aria-hidden="true" className={cn(ICON_TILE_CLASS, 'bg-hl-3 text-hl-ink')}>
          <UploadIcon className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word">
            {section.importTitle}
          </h3>
          <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
            {section.importHelper}
          </p>
        </div>
      </header>

      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          data-slot="settings-import-input"
          onChange={onFileChange}
        />
        <Button
          type="button"
          variant="outline"
          className="min-h-11 border-foreground/60 bg-paper text-foreground"
          disabled={importing}
          aria-busy={importing}
          aria-label={section.importInputLabel}
          data-slot="settings-import-button"
          onClick={() => fileInputRef.current?.click()}
        >
          {importing ? (
            <Spinner aria-hidden="true" />
          ) : (
            <UploadIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {importing ? section.importing : section.importButton}
        </Button>
      </div>

      <ImportReceipt summary={receipt} />
    </section>
  )
}

/** Compact "Data ka rasta" strip mirroring the landing privacy flow. */
export function DataRouteStrip({ className }: { className?: string }) {
  const route = copy.settings.data.dataRoute
  return (
    <div
      data-slot="data-route"
      role="group"
      aria-label={route.aria}
      className={cn(
        '@container flex min-w-0 flex-col gap-2 rounded-lg border border-dashed border-foreground/40 bg-background/60 p-3',
        className,
      )}
    >
      <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
        {route.title}
      </p>
      <div className="flex min-w-0 flex-col items-stretch gap-2 @md:flex-row @md:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1 rounded-md border-2 border-foreground/80 bg-paper px-2.5 py-2 shadow-ink">
          <span className="min-w-0 font-hand text-xs font-bold text-foreground wrap-break-word">
            {route.browser}
          </span>
          <ul className="flex min-w-0 list-none flex-wrap gap-1">
            {route.browserItems.map((item) => (
              <li
                key={item}
                className="rounded-md border border-foreground/30 bg-hl-1 px-1.5 py-0.5 text-xs font-semibold text-hl-ink"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex shrink-0 items-center justify-center gap-1 text-xs font-semibold text-muted-foreground @md:flex-col">
          <ArrowDownIcon aria-hidden="true" className="size-4 @md:hidden" />
          <ArrowRightIcon aria-hidden="true" className="hidden size-4 @md:block" />
          <span className="min-w-0 text-center wrap-break-word">{route.request}</span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-md border-2 border-foreground/80 bg-sticky px-2.5 py-2 shadow-ink">
          <span className="min-w-0 font-hand text-xs font-bold text-foreground wrap-break-word">
            {route.provider}
          </span>
          <span className="min-w-0 text-xs leading-relaxed text-foreground wrap-break-word">
            {route.note}
          </span>
        </div>
      </div>
    </div>
  )
}

/** Privacy explainer card with the existing points plus the compact data route. */
export function PrivacyCard({ className }: { className?: string }) {
  const section = copy.settings.data
  return (
    <div data-slot="privacy-card" className={cn(PAPER_CARD_CLASS, 'flex flex-col gap-3', className)}>
      <p className="flex min-w-0 items-start gap-2 text-sm font-semibold text-foreground">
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
      <DataRouteStrip />
      <p className="min-w-0 font-hand text-sm font-bold text-muted-foreground wrap-break-word">
        {section.privacyFoot}
      </p>
    </div>
  )
}

export type KhatraZoneCardProps = {
  exporting: boolean
  onBackupFirst: () => void
  onDeleteChats: () => void
  onDeleteDocs: () => void
  onDeleteMemories: () => void
  onDeleteEverything: () => void
  className?: string
}

/** "Khatra zone": separated paper card with a red margin, wipe note and backup-first path. */
export function KhatraZoneCard({
  exporting,
  onBackupFirst,
  onDeleteChats,
  onDeleteDocs,
  onDeleteMemories,
  onDeleteEverything,
  className,
}: KhatraZoneCardProps) {
  const section = copy.settings.data
  const helpers = copy.settings.helpers
  const headingId = useId()
  return (
    <section
      data-slot="khatra-zone"
      aria-labelledby={headingId}
      className={cn(
        'relative @container min-w-0 overflow-hidden rounded-xl border-2 border-destructive/60 bg-paper py-4 pr-4 pl-6 text-foreground shadow-ink sm:pl-8',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-3 bg-destructive/10 sm:w-4"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-3 w-0.5 bg-destructive sm:left-4"
      />
      <header className="flex min-w-0 flex-col gap-1.5">
        <h2
          id={headingId}
          className="flex min-w-0 items-center gap-2 font-sans text-lg leading-snug font-semibold tracking-tight text-foreground"
        >
          <AlertTriangleIcon aria-hidden="true" className="size-5 shrink-0 text-destructive" />
          <span className="min-w-0 wrap-break-word">{section.khatraZoneTitle}</span>
        </h2>
        <p className="min-w-0 text-sm leading-relaxed text-muted-foreground wrap-break-word">
          {section.khatraZoneDescription}
        </p>
      </header>

      <div className="mt-4 flex min-w-0 flex-col gap-2 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
        <p className="min-w-0 text-sm leading-relaxed font-medium text-foreground wrap-break-word">
          {section.khatraZoneWipeNote}
        </p>
        <p className="min-w-0 text-xs leading-relaxed text-muted-foreground wrap-break-word">
          {section.khatraZoneBackupFirst}
        </p>
        <div className="flex min-w-0">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 w-full border-foreground/60 bg-paper text-foreground sm:w-auto"
            disabled={exporting}
            aria-busy={exporting}
            data-slot="khatra-backup-button"
            onClick={onBackupFirst}
          >
            {exporting ? (
              <Spinner aria-hidden="true" />
            ) : (
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {exporting ? section.exporting : section.khatraZoneBackupButton}
          </Button>
        </div>
      </div>

      <ItemGroup className="mt-4 gap-2.5">
        <SettingRow
          className={KHATRA_ROW_CLASS}
          actionsClassName={KHATRA_ACTIONS_CLASS}
          title={section.deleteChatsTitle}
          description={section.deleteChatsHelper}
          actions={
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              data-slot="delete-chats-button"
              onClick={onDeleteChats}
            >
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              {section.deleteChatsButton}
            </Button>
          }
        />
        <SettingRow
          className={KHATRA_ROW_CLASS}
          actionsClassName={KHATRA_ACTIONS_CLASS}
          title={section.deleteDocsTitle}
          description={section.deleteDocsHelper}
          actions={
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              data-slot="delete-docs-button"
              onClick={onDeleteDocs}
            >
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              {section.deleteDocsButton}
            </Button>
          }
        />
        <SettingRow
          className={KHATRA_ROW_CLASS}
          actionsClassName={KHATRA_ACTIONS_CLASS}
          title={section.deleteMemoriesTitle}
          description={section.deleteMemoriesHelper}
          actions={
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              data-slot="delete-memories-button"
              onClick={onDeleteMemories}
            >
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              {section.deleteMemoriesButton}
            </Button>
          }
        />
        <SettingRow
          className={KHATRA_ROW_CLASS}
          actionsClassName={KHATRA_ACTIONS_CLASS}
          title={section.deleteEverythingTitle}
          description={pickLine(helpers.deleteEverything, 'settings-delete-everything')}
          actions={
            <Button
              type="button"
              variant="destructive"
              className="min-h-11"
              data-slot="delete-everything-button"
              onClick={onDeleteEverything}
            >
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
              {section.deleteEverythingButton}
            </Button>
          }
        />
      </ItemGroup>
    </section>
  )
}
