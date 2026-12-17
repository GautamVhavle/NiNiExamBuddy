// Goals.tsx, Settings › Padhai goals (Task 8.3): gamification switch and the
// 20 / 50 / 100 daily Dimaag Points goal.
import { TrophyIcon } from 'lucide-react'
import type { DailyGoal } from '@/stores/settings'
import { PixelGlyph } from '@/components/brand/PixelGlyph'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { ItemGroup } from '@/components/ui/item'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { copy, pickLine } from '@/copy'
import { useSettings } from '@/stores/settings'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'

const GOAL_VALUES: readonly DailyGoal[] = [20, 50, 100]

function isDailyGoal(value: string): value is `${DailyGoal}` {
  return value === '20' || value === '50' || value === '100'
}

export default function GoalsSection() {
  const gamification = useSettings((state) => state.gamification)
  const dailyGoal = useSettings((state) => state.dailyGoal)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.goals
  const helpers = copy.settings.helpers

  const options = GOAL_VALUES.map((goal) => {
    const meta = section.dailyGoals[String(goal) as keyof typeof section.dailyGoals]
    return {
      value: String(goal) as `${DailyGoal}`,
      label: (
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="font-display text-xl leading-none">{meta.label}</span>
          <span className="font-hand text-xs font-bold text-muted-foreground">
            {section.pointsUnit}
          </span>
        </span>
      ),
      description: meta.description,
    }
  })

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
      className="gap-5"
    >
      <ItemGroup className="gap-2.5">
        <SettingRow
          icon={<TrophyIcon />}
          title={section.gamificationTitle}
          description={pickLine(helpers.gamification, 'settings-gamification')}
          htmlFor="settings-gamification"
          actions={
            <Switch
              className="after:-inset-x-3 after:-inset-y-3.5"
              id="settings-gamification"
              aria-label={section.gamificationTitle}
              checked={gamification}
              onCheckedChange={(checked) => {
                setSettings({ gamification: checked })
                flash()
              }}
            />
          }
        />
      </ItemGroup>

      {!gamification ? (
        <p className="min-w-0 rounded-lg border border-warning/60 bg-warning/10 px-3 py-2 font-hand text-sm font-bold text-foreground wrap-break-word">
          {section.hiddenNote}
        </p>
      ) : null}

      <FieldGroup>
        <Field>
          <FieldLabel className="gap-2">
            <PixelGlyph glyph="flame" size={20} active={gamification} />
            {section.dailyGoalTitle}
          </FieldLabel>
          <FieldDescription>{section.dailyGoalHelper}</FieldDescription>
          <ChoiceGroup
            value={String(dailyGoal) as `${DailyGoal}`}
            onChange={(value) => {
              if (!isDailyGoal(value)) return
              const next = Number(value) as DailyGoal
              if (next === dailyGoal) return
              setSettings({ dailyGoal: next })
              flash()
            }}
            options={options}
            ariaLabel={section.dailyGoalAria}
            layout="cards"
            columns={3}
          />
        </Field>
      </FieldGroup>
    </PageSection>
  )
}
