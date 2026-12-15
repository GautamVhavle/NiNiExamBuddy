// Memory.tsx, Settings › Yaadein (Task 8.3): memoryEnabled switch plus the
// MemoryManager (grouped memories with edit/pin/delete/add/wipe).
import { BrainIcon } from 'lucide-react'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { ItemGroup } from '@/components/ui/item'
import { Switch } from '@/components/ui/switch'
import { copy } from '@/copy'
import { MemoryManager } from '@/features/memory/MemoryManager'
import { useSettings } from '@/stores/settings'
import { useSavedFlash } from '../SavedNotice'

const MEMORY_SWITCH_ID = 'settings-memory-enabled'

export default function MemorySection() {
  const memoryEnabled = useSettings((state) => state.memoryEnabled)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.memory

  return (
    <>
      <PageSection
        eyebrow={section.eyebrow}
        title={section.title}
        description={section.description}
        className="gap-5"
      >
        <ItemGroup className="gap-2.5">
          <SettingRow
            icon={<BrainIcon />}
            title={section.enabledTitle}
            description={section.enabledHelper}
            htmlFor={MEMORY_SWITCH_ID}
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id={MEMORY_SWITCH_ID}
                aria-label={section.enabledTitle}
                checked={memoryEnabled}
                onCheckedChange={(checked) => {
                  setSettings({ memoryEnabled: checked })
                  flash()
                }}
              />
            }
          />
        </ItemGroup>
        {!memoryEnabled ? (
          <p className="min-w-0 rounded-lg border border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm font-bold text-foreground wrap-break-word">
            {section.pausedNote}
          </p>
        ) : null}
      </PageSection>

      <PageSection title={section.listTitle} description={section.listDescription}>
        <MemoryManager />
      </PageSection>
    </>
  )
}
