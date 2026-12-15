// ChatBehaviour.tsx, Settings › Chat ka mood (Task 8.3): thinking visibility,
// enter-to-send, suggestions, idle nudges and copy tone (Masti / Seedha).
import { useEffect, useState } from 'react'
import { BellIcon, BellRingIcon, BrainIcon, MessageSquareIcon, PaletteIcon, SparklesIcon } from 'lucide-react'
import { toast } from 'sonner'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { ItemGroup } from '@/components/ui/item'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import { copy, pickLine } from '@/copy'
import {
  getNotificationPermission,
  requestNotificationPermission,
  type NotifyPermission,
} from '@/lib/notifications'
import { useSettings } from '@/stores/settings'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'

export default function ChatBehaviourSection() {
  const showReasoning = useSettings((state) => state.showReasoning)
  const enterToSend = useSettings((state) => state.enterToSend)
  const suggestions = useSettings((state) => state.suggestions)
  const idleNudges = useSettings((state) => state.idleNudges)
  const copyTone = useSettings((state) => state.copyTone)
  const browserNotifications = useSettings((state) => state.browserNotifications)
  const setSettings = useSettings((state) => state.set)
  const flash = useSavedFlash()
  const section = copy.settings.chat
  const helpers = copy.settings.helpers
  const [permission, setPermission] = useState<NotifyPermission>(() =>
    getNotificationPermission(),
  )
  const [requesting, setRequesting] = useState(false)

  useEffect(() => {
    const refresh = () => setPermission(getNotificationPermission())
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  const update = (patch: Parameters<typeof setSettings>[0]) => {
    setSettings(patch)
    flash()
  }

  const enableNotifications = () => {
    if (requesting) return
    if (permission === 'granted') {
      update({ browserNotifications: true })
      return
    }
    if (permission === 'denied') {
      toast.error(copy.notifications.promptDenied)
      return
    }
    setRequesting(true)
    void requestNotificationPermission()
      .then((next) => {
        setPermission(next)
        if (next === 'granted') {
          update({ browserNotifications: true })
          toast.success(copy.notifications.promptGranted)
        } else if (next === 'denied') {
          toast.error(copy.notifications.promptDenied)
        }
      })
      .finally(() => setRequesting(false))
  }

  const notificationsDescription =
    permission === 'unsupported'
      ? section.browserNotificationsDescUnsupported
      : permission === 'denied'
        ? section.browserNotificationsDescDenied
        : permission === 'granted'
          ? section.browserNotificationsDescGranted
          : pickLine(helpers.browserNotifications, 'settings-browser-notifications')

  const toneOptions = [
    {
      value: 'masti' as const,
      label: section.tones.masti.label,
      description: section.tones.masti.description,
    },
    {
      value: 'seedha' as const,
      label: section.tones.seedha.label,
      description: section.tones.seedha.description,
    },
  ]

  return (
    <div data-copy-tone={copyTone} className="contents">
      <PageSection
        eyebrow={section.eyebrow}
        title={section.title}
        description={section.description}
        className="gap-5"
      >
        <ItemGroup className="gap-2.5">
          <SettingRow
            icon={<BrainIcon />}
            title={section.showReasoningTitle}
            description={pickLine(helpers.showReasoning, 'settings-show-reasoning')}
            htmlFor="settings-show-reasoning"
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id="settings-show-reasoning"
                aria-label={section.showReasoningTitle}
                checked={showReasoning}
                onCheckedChange={(checked) => update({ showReasoning: checked })}
              />
            }
          />
          <SettingRow
            icon={<MessageSquareIcon />}
            title={section.enterToSendTitle}
            description={pickLine(helpers.enterToSend, 'settings-enter-to-send-0')}
            htmlFor="settings-enter-to-send"
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id="settings-enter-to-send"
                aria-label={section.enterToSendTitle}
                checked={enterToSend}
                onCheckedChange={(checked) => update({ enterToSend: checked })}
              />
            }
          />
          <SettingRow
            icon={<SparklesIcon />}
            title={section.suggestionsTitle}
            description={pickLine(helpers.suggestions, 'settings-suggestions-0')}
            htmlFor="settings-suggestions"
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id="settings-suggestions"
                aria-label={section.suggestionsTitle}
                checked={suggestions}
                onCheckedChange={(checked) => update({ suggestions: checked })}
              />
            }
          />
          <SettingRow
            icon={<BellRingIcon />}
            title={section.browserNotificationsTitle}
            description={notificationsDescription}
            htmlFor={
              permission === 'granted' ? 'settings-browser-notifications' : undefined
            }
            actions={
              permission === 'unsupported' ? null : permission === 'denied' ? (
                <span className="rounded-full border border-border bg-muted px-3 py-1.5 font-hand text-xs font-bold text-muted-foreground">
                  {section.browserNotificationsBlocked}
                </span>
              ) : permission === 'default' ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 px-4"
                  disabled={requesting}
                  onClick={enableNotifications}
                >
                  {copy.notifications.promptAllow}
                </Button>
              ) : (
                <Switch
                  className="after:-inset-x-3 after:-inset-y-3.5"
                  id="settings-browser-notifications"
                  aria-label={section.browserNotificationsTitle}
                  checked={browserNotifications}
                  onCheckedChange={(checked) => update({ browserNotifications: checked })}
                />
              )
            }
          />
          <SettingRow
            icon={<BellIcon />}
            title={section.idleNudgesTitle}
            description={pickLine(helpers.idleNudges, 'settings-idle-nudges')}
            htmlFor="settings-idle-nudges"
            actions={
              <Switch
                className="after:-inset-x-3 after:-inset-y-3.5"
                id="settings-idle-nudges"
                aria-label={section.idleNudgesTitle}
                checked={idleNudges}
                onCheckedChange={(checked) => update({ idleNudges: checked })}
              />
            }
          />
        </ItemGroup>

        <FieldGroup>
          <Field>
            <FieldLabel className="gap-2">
              <PaletteIcon aria-hidden="true" className="size-4 text-muted-foreground" />
              {section.copyToneTitle}
            </FieldLabel>
            <FieldDescription>
              {pickLine(helpers.copyTone, 'settings-copy-tone')}
            </FieldDescription>
            <ChoiceGroup
              value={copyTone}
              onChange={(value) => {
                if (value === copyTone) return
                update({ copyTone: value })
              }}
              options={toneOptions}
              ariaLabel={section.copyToneAria}
              layout="cards"
            />
          </Field>
        </FieldGroup>
      </PageSection>
    </div>
  )
}
