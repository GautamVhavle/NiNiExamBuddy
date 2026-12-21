import { useEffect, useState } from 'react'
import { DownloadIcon, TriangleAlertIcon } from 'lucide-react'
import { cn } from 'cn'
import { downloadBlob } from '@/lib/download'
import { localDateStamp } from '@/lib/utils'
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

// Torn-paper bottom edge for the sticky strip (decorative, docs/design-system.md §7).
// Drawn as a fill plus a vector-effect stroke so it scales to any width and
// keeps the 1 px border-warning hairline in every theme.
const TORN_EDGE_FILL =
  'M0 0 H240 V1.6 L229.1 6.2 L222.6 1.6 L213.9 6.2 L204.2 2.1 L196.6 6.8 L185.7 1.6 L179.2 7.4 L170.5 2.1 L160.7 6.8 L153.1 1.6 L146.6 6.8 L135.7 1.6 L127.1 6.2 L117.3 2.1 L109.7 6.2 L103.2 1.6 L92.3 7.4 L83.6 2.1 L76 6.2 L66.2 1.6 L59.7 7.4 L51 1.6 L40.2 6.8 L32.6 1.6 L23.9 6.2 L17.4 2.1 L7.6 6.8 L0 1.8 Z'
const TORN_EDGE_LINE =
  'M0 1.8 L7.6 6.8 L17.4 2.1 L23.9 6.2 L32.6 1.6 L40.2 6.8 L51 1.6 L59.7 7.4 L66.2 1.6 L76 6.2 L83.6 2.1 L92.3 7.4 L103.2 1.6 L109.7 6.2 L117.3 2.1 L127.1 6.2 L135.7 1.6 L146.6 6.8 L153.1 1.6 L160.7 6.8 L170.5 2.1 L179.2 7.4 L185.7 1.6 L196.6 6.8 L204.2 2.1 L213.9 6.2 L222.6 1.6 L229.1 6.2 L240 1.6'

function TornEdge() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 240 8"
      preserveAspectRatio="none"
      data-slot="storage-banner-torn-edge"
      className="block h-2 w-full"
    >
      <path d={TORN_EDGE_FILL} className="fill-sticky" />
      <path
        d={TORN_EDGE_LINE}
        fill="none"
        strokeWidth={1}
        vectorEffect="non-scaling-stroke"
        className="stroke-warning"
      />
    </svg>
  )
}

/**
 * Persistent storage warning (Review Focus 4): appears whenever browser storage
 * is full or blocked, explains that chats are memory-only, and offers a JSON
 * backup. Restyled as a torn amber sticky strip (docs/design-system.md §7),
 * rendered in-flow by AppFrame so it never covers route headers or controls.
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
      downloadBlob(blob, `niniexambuddy-backup-${localDateStamp()}.json`)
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
      className={cn('@container shrink-0', className)}
    >
      <div className="flex min-w-0 flex-col gap-2 border-x border-t border-warning bg-sticky px-3 py-2 text-foreground @md:flex-row @md:items-center @md:gap-3 @md:px-6">
        <div
          role="status"
          aria-live="polite"
          className="flex min-w-0 flex-1 items-start gap-2"
        >
          <span
            aria-hidden="true"
            className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border border-warning/60 bg-warning/15 text-warning @md:mt-0"
          >
            <TriangleAlertIcon className="size-3.5" />
          </span>
          <div className="min-w-0">
            <p className="min-w-0 text-sm leading-snug font-semibold wrap-break-word">
              {copy.data.storageWarn}
            </p>
            <p className="min-w-0 text-xs leading-snug wrap-break-word">{hint}</p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="min-h-11 shrink-0 self-start border-warning bg-background text-foreground hover:bg-muted @md:self-auto"
          disabled={exporting}
          onClick={handleExport}
        >
          <DownloadIcon aria-hidden="true" />
          {exporting ? copy.status.storage.exporting : copy.status.storage.exportButton}
        </Button>
      </div>
      <TornEdge />
    </div>
  )
}
