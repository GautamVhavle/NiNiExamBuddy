import { useEffect, useState } from 'react'
import { DownloadIcon, TriangleAlertIcon } from 'lucide-react'
import { cn } from 'cn'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import {
  exportAll,
  getStorageHealth,
  initStorageHealth,
  subscribeStorage,
  type StorageHealth,
} from '@/lib/db'

export type StorageBannerProps = {
  /** Preview override for /dev/kitchen-sink; when omitted, live storage health is shown. */
  health?: StorageHealth
  className?: string
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Persistent storage warning (Review Focus 4): appears whenever browser storage
 * is full or blocked, explains that chats are memory-only, and offers a JSON
 * export. Rendered in-flow by AppFrame so it never covers route headers.
 */
export function StorageBanner({ health: forcedHealth, className }: StorageBannerProps) {
  const [liveHealth, setLiveHealth] = useState<StorageHealth | null>(() => getStorageHealth())
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    if (forcedHealth !== undefined) return
    let active = true
    const unsubscribe = subscribeStorage((event) => {
      if (active) setLiveHealth(event.health)
    })
    initStorageHealth()
      .then((next) => {
        if (active) setLiveHealth(next)
      })
      .catch(() => {
        if (active) setLiveHealth('unavailable')
      })
    return () => {
      active = false
      unsubscribe()
    }
  }, [forcedHealth])

  const health = forcedHealth ?? liveHealth
  if (health !== 'unavailable' && health !== 'nearly-full') return null

  const hint =
    health === 'nearly-full' ? copy.data.storageNearlyFull : copy.data.storageUnavailable

  const handleExport = async () => {
    if (exporting) return
    setExporting(true)
    try {
      const blob = await exportAll()
      const day = new Date().toISOString().slice(0, 10)
      downloadBlob(blob, `niniexambuddy-backup-${day}.json`)
      toast.success(copy.data.exportDone)
    } catch {
      toast.error(copy.data.exportFailed)
    } finally {
      setExporting(false)
    }
  }

  return (
    <div
      data-slot="storage-banner"
      data-health={health}
      role="status"
      aria-live="polite"
      className={cn(
        'flex shrink-0 flex-col gap-2 border-b border-warning bg-warning/10 px-4 py-2.5 text-foreground sm:flex-row sm:items-center sm:gap-3 sm:px-6',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="min-w-0">
          <p className="min-w-0 text-sm font-medium wrap-break-word">{copy.data.storageWarn}</p>
          <p className="min-w-0 text-xs text-muted-foreground wrap-break-word">{hint}</p>
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        size="lg"
        className="min-h-11 shrink-0 self-start bg-background sm:self-auto"
        disabled={exporting}
        onClick={handleExport}
      >
        <DownloadIcon aria-hidden="true" />
        {exporting ? copy.data.exporting : copy.data.exportButton}
      </Button>
    </div>
  )
}
