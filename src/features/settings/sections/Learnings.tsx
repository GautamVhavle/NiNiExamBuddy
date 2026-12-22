// Learnings.tsx, Settings › Self-learning: master switch, calm paused slip
// and the scoped LearnManager board (docs/design-system.md §7).
import { SparklesIcon } from 'lucide-react'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { ItemGroup } from '@/components/ui/item'
import { Switch } from '@/components/ui/switch'
import { copy } from '@/copy'
import { LearnPausedNote } from '@/features/learnings/LearnBoard'
import { LearnManager } from '@/features/learnings/LearnManager'
import { useSettings } from '@/stores/settings'
import { useSavedFlash } from '../SavedNotice'

const SELF_LEARN_SWITCH_ID = 'settings-self-learn-enabled'

export default function LearningsSection() {
  const selfLearnEnabled = useSettings((state) => state.selfLearnEnabled)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.learnings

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
            icon={<SparklesIcon />}
            title={section.enabledTitle}
            description={section.enabledHelper}
            htmlFor={SELF_LEARN_SWITCH_ID}
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id={SELF_LEARN_SWITCH_ID}
                aria-label={section.enabledTitle}
                checked={selfLearnEnabled}
                onCheckedChange={(checked) => {
                  setSettings({ selfLearnEnabled: checked })
                  flash()
                }}
              />
            }
          />
        </ItemGroup>
        {!selfLearnEnabled ? <LearnPausedNote /> : null}
      </PageSection>

      <PageSection title={section.listTitle} description={section.listDescription}>
        <LearnManager />
      </PageSection>
    </>
  )
}
