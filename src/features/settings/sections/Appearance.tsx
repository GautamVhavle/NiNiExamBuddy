// Appearance.tsx, Settings › Look & feel (Task 8.3): 6 themes + System as mini
// Rough Copy pages, font size, density, chat width, highlighter, motion and
// haptics. Every control writes `useSettings` immediately; `initThemeRuntime`
// (theme/font/density/width) and `useMotionPrefs` (motion/haptics) react live.
import {
  BookOpenIcon,
  MoonIcon,
  MoveHorizontalIcon,
  PaletteIcon,
  SmartphoneIcon,
  SparklesIcon,
  TypeIcon,
} from 'lucide-react'
import type { ChatWidth, Density, FontScale, MotionPref, PaperStyle } from '@/stores/settings'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { ItemGroup } from '@/components/ui/item'
import { Switch } from '@/components/ui/switch'
import { copy, pickLine } from '@/copy'
import { haptic } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'
import {
  AppearanceLivePreview,
  ThemeCardGrid,
  type ThemeChoice,
} from '../ThemePreviewCard'

const FONT_SCALES: readonly FontScale[] = ['sm', 'md', 'lg']
const DENSITIES: readonly Density[] = ['cozy', 'compact']
const CHAT_WIDTHS: readonly ChatWidth[] = ['focused', 'wide']
const MOTION_PREFS: readonly MotionPref[] = ['system', 'full', 'reduced']
const PAPER_STYLES: readonly PaperStyle[] = ['ruled', 'plain']

function isFontScale(value: string): value is FontScale {
  return (FONT_SCALES as readonly string[]).includes(value)
}

function isDensity(value: string): value is Density {
  return (DENSITIES as readonly string[]).includes(value)
}

function isChatWidth(value: string): value is ChatWidth {
  return (CHAT_WIDTHS as readonly string[]).includes(value)
}

function isMotionPref(value: string): value is MotionPref {
  return (MOTION_PREFS as readonly string[]).includes(value)
}

function isPaperStyle(value: string): value is PaperStyle {
  return (PAPER_STYLES as readonly string[]).includes(value)
}

export default function AppearanceSection() {
  const theme = useSettings((state) => state.theme)
  const fontScale = useSettings((state) => state.fontScale)
  const density = useSettings((state) => state.density)
  const chatWidth = useSettings((state) => state.chatWidth)
  const paperStyle = useSettings((state) => state.paperStyle)
  const highlighter = useSettings((state) => state.highlighter)
  const motion = useSettings((state) => state.motion)
  const haptics = useSettings((state) => state.haptics)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.appearance
  const helpers = copy.settings.helpers

  const update = (patch: Parameters<typeof setSettings>[0]) => {
    setSettings(patch)
    flash()
  }

  return (
    <PageSection
      eyebrow={section.eyebrow}
      title={section.title}
      description={section.description}
      className="gap-5"
    >
      <AppearanceLivePreview
        theme={theme}
        fontScale={fontScale}
        density={density}
        chatWidth={chatWidth}
        paperStyle={paperStyle}
        highlighter={highlighter}
        motion={motion}
      />

      <FieldGroup className="gap-6">
        <Field>
          <FieldLabel className="gap-2">
            <PaletteIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.themeLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.theme, 'settings-theme')}
          </FieldDescription>
          <ThemeCardGrid
            value={theme}
            onChange={(next: ThemeChoice) => {
              if (next === theme) return
              update({ theme: next })
            }}
          />
        </Field>

        <Field>
          <FieldLabel className="gap-2">
            <BookOpenIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.paperStyleLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.paperStyle, 'settings-paper-style')}
          </FieldDescription>
          <ChoiceGroup
            value={paperStyle}
            onChange={(value) => {
              if (!isPaperStyle(value) || value === paperStyle) return
              update({ paperStyle: value })
            }}
            options={PAPER_STYLES.map((value) => ({
              value,
              label: section.paperStyles[value],
              description: section.paperStyleDescriptions[value],
            }))}
            ariaLabel={section.paperStyleAria}
            layout="cards"
          />
        </Field>

        <Field>
          <FieldLabel className="gap-2">
            <TypeIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.fontSizeLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.fontScale, 'settings-font-scale')}
          </FieldDescription>
          <ChoiceGroup
            value={fontScale}
            onChange={(value) => {
              if (!isFontScale(value) || value === fontScale) return
              update({ fontScale: value })
            }}
            options={FONT_SCALES.map((value) => ({
              value,
              label: section.fontSizes[value],
            }))}
            ariaLabel={section.fontSizeAria}
          />
          <p
            aria-live="polite"
            className="min-w-0 rounded-lg border border-dashed border-border bg-paper px-3 py-2 leading-[1.65] wrap-break-word text-foreground text-[length:var(--message-size)]"
          >
            {section.fontSizeSample}
          </p>
        </Field>

        <Field>
          <FieldLabel className="gap-2">
            <SparklesIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.densityLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.density, 'settings-density')}
          </FieldDescription>
          <ChoiceGroup
            value={density}
            onChange={(value) => {
              if (!isDensity(value) || value === density) return
              update({ density: value })
            }}
            options={DENSITIES.map((value) => ({
              value,
              label: section.densities[value],
            }))}
            ariaLabel={section.densityAria}
          />
        </Field>

        <Field>
          <FieldLabel className="gap-2">
            <MoveHorizontalIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.chatWidthLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.chatWidth, 'settings-chat-width')}
          </FieldDescription>
          <ChoiceGroup
            value={chatWidth}
            onChange={(value) => {
              if (!isChatWidth(value) || value === chatWidth) return
              update({ chatWidth: value })
            }}
            options={CHAT_WIDTHS.map((value) => ({
              value,
              label: section.chatWidths[value],
            }))}
            ariaLabel={section.chatWidthAria}
          />
        </Field>
      </FieldGroup>

      <ItemGroup className="gap-2.5">
        <SettingRow
          icon={<SparklesIcon />}
          title={section.highlighterTitle}
          description={pickLine(helpers.highlighter, 'settings-highlighter')}
          htmlFor="settings-highlighter"
          actions={
            <Switch
              className="after:-inset-x-3 after:-inset-y-3.5"
              id="settings-highlighter"
              aria-label={section.highlighterTitle}
              checked={highlighter}
              onCheckedChange={(checked) => update({ highlighter: checked })}
            />
          }
        />
      </ItemGroup>

      <FieldGroup>
        <Field>
          <FieldLabel className="gap-2">
            <MoonIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            {section.motionLabel}
          </FieldLabel>
          <FieldDescription>
            {pickLine(helpers.motion, 'settings-motion')}
          </FieldDescription>
          <ChoiceGroup
            value={motion}
            onChange={(value) => {
              if (!isMotionPref(value) || value === motion) return
              update({ motion: value })
            }}
            options={MOTION_PREFS.map((value) => ({
              value,
              label: section.motions[value],
              description: section.motionDescriptions[value],
            }))}
            ariaLabel={section.motionAria}
            layout="cards"
          />
        </Field>
      </FieldGroup>

      <ItemGroup className="gap-2.5">
        <SettingRow
          icon={<SmartphoneIcon />}
          title={section.hapticsTitle}
          description={pickLine(helpers.haptics, 'settings-haptics')}
          htmlFor="settings-haptics"
          actions={
            <Switch
              className="after:-inset-x-3 after:-inset-y-3.5"
              id="settings-haptics"
              aria-label={section.hapticsTitle}
              checked={haptics}
              onCheckedChange={(checked) => {
                update({ haptics: checked })
                // Turning haptics on earns one sample tap; turning it off stays silent.
                if (checked) haptic('tap')
              }}
            />
          }
        />
      </ItemGroup>
    </PageSection>
  )
}
