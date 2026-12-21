// ChatBehaviour.tsx, Settings › Chat ka mood (Task 8.3): thinking visibility,
// enter-to-send, suggestions, idle nudges and copy tone (Masti / Seedha).
import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import {
  BellIcon,
  BellRingIcon,
  BrainIcon,
  CheckIcon,
  MessageSquareIcon,
  PaletteIcon,
  SparklesIcon,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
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
import type { CopyTone } from '@/stores/settings'
import { useSettings } from '@/stores/settings'
import { ChoiceGroup } from '../ChoiceGroup'
import { useSavedFlash } from '../SavedNotice'

const NOTIFICATIONS_SWITCH_ID = 'settings-browser-notifications'
const TONE_ORDER: readonly CopyTone[] = ['masti', 'seedha']

function ToggleConsequence({ helper, consequence }: { helper: string; consequence: string }) {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className="min-w-0 wrap-break-word">{helper}</span>
      <span className="min-w-0 font-hand text-xs leading-snug font-bold text-primary wrap-break-word">
        {consequence}
      </span>
    </span>
  )
}

function ChatGroup({
  title,
  hint,
  swipeClass,
  children,
}: {
  title: string
  hint: string
  swipeClass: string
  children: ReactNode
}) {
  const headingId = useId()
  return (
    <section
      aria-labelledby={headingId}
      data-slot="chat-setting-group"
      className="flex min-w-0 flex-col gap-2.5"
    >
      <header className="flex min-w-0 items-start gap-2">
        <span
          aria-hidden="true"
          className={cn(
            'mt-1.5 inline-block h-2 w-5 shrink-0 -rotate-1 rounded-[1px]',
            swipeClass,
          )}
        />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3
            id={headingId}
            className="min-w-0 font-hand text-base leading-snug font-bold text-foreground wrap-break-word"
          >
            {title}
          </h3>
          <p className="min-w-0 text-xs leading-snug text-muted-foreground wrap-break-word">
            {hint}
          </p>
        </div>
      </header>
      <div className="flex min-w-0 flex-col gap-2.5">{children}</div>
    </section>
  )
}

export type ToneSamplePairProps = {
  value: CopyTone
  className?: string
}

/** The same sentence in Masti and Seedha, with the active copy tone highlighted. */
export function ToneSamplePair({ value, className }: ToneSamplePairProps) {
  const section = copy.settings.chat
  return (
    <div
      data-slot="chat-tone-sample"
      role="group"
      aria-label={section.toneSampleAria}
      className={cn(
        '@container flex min-w-0 flex-col gap-2 rounded-xl border border-border bg-paper p-2.5',
        className,
      )}
    >
      <p className="min-w-0 font-hand text-xs leading-snug font-bold text-muted-foreground wrap-break-word">
        {section.toneSampleTitle}
      </p>
      <div className="grid min-w-0 gap-2 @sm:grid-cols-2">
        {TONE_ORDER.map((tone) => {
          const active = tone === value
          return (
            <div
              key={tone}
              data-tone-option={tone}
              data-active={active ? 'true' : undefined}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'flex min-w-0 flex-col gap-1 rounded-lg border-2 px-2.5 py-2 text-[length:var(--message-size)] leading-relaxed transition-colors duration-150 ease-out motion-reduce:transition-none',
                active
                  ? 'border-primary bg-hl-1 text-hl-ink shadow-ink'
                  : 'border-border bg-background/60 text-foreground',
              )}
            >
              <span className="flex min-w-0 items-center gap-1.5 font-hand text-xs leading-none font-bold wrap-break-word">
                {active ? (
                  <CheckIcon aria-hidden="true" className="size-3.5 shrink-0" />
                ) : null}
                <span className="min-w-0">{section.tones[tone].label}</span>
              </span>
              <p className="min-w-0 wrap-break-word">{section.toneSamples[tone]}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export type BrowserNotificationsNoteProps = {
  permission: NotifyPermission
  checked: boolean
  requesting?: boolean
  onEnable: () => void
  onToggle: (checked: boolean) => void
  className?: string
}

/**
 * Sticky desk note for Settings › Chat ka mood, kept in the same visual and
 * wording family as the in-chat Notification ask (Task 3.9). Permission
 * requests and settings writes stay with the owner.
 */
export function BrowserNotificationsNote({
  permission,
  checked,
  requesting = false,
  onEnable,
  onToggle,
  className,
}: BrowserNotificationsNoteProps) {
  const bodyId = useId()
  const section = copy.settings.chat
  const helpers = copy.settings.helpers
  const description =
    permission === 'unsupported'
      ? section.browserNotificationsDescUnsupported
      : permission === 'denied'
        ? section.browserNotificationsDescDenied
        : permission === 'granted'
          ? checked
            ? section.browserNotificationsDescGranted
            : section.browserNotificationsDescGrantedOff
          : pickLine(helpers.browserNotifications, 'settings-browser-notifications')
  const consequence =
    permission === 'granted'
      ? checked
        ? section.consequences.browserNotificationsOn
        : section.consequences.browserNotificationsOff
      : null

  return (
    <div
      data-slot="settings-browser-notifications"
      data-permission={permission}
      className={cn(
        '@container relative min-w-0 rounded-[6px] border-2 border-foreground/70 bg-sticky px-3 py-3 text-foreground shadow-ink',
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -top-1.5 left-6 h-3 w-9 -rotate-2 rounded-[2px] border border-foreground/20 bg-hl-1/70"
      />
      <div className="flex min-w-0 flex-col gap-3 @min-[30rem]:flex-row @min-[30rem]:items-start @min-[30rem]:justify-between">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span
            aria-hidden="true"
            className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-foreground/20 bg-hl-1 text-hl-ink"
          >
            <BellRingIcon className="size-4" />
          </span>
          <div className="flex min-w-0 flex-1 flex-col gap-0.5">
            {permission === 'granted' ? (
              <label
                htmlFor={NOTIFICATIONS_SWITCH_ID}
                className="min-w-0 cursor-pointer font-hand text-sm leading-snug font-bold text-foreground wrap-break-word"
              >
                {section.browserNotificationsTitle}
              </label>
            ) : (
              <p className="min-w-0 font-hand text-sm leading-snug font-bold text-foreground wrap-break-word">
                {section.browserNotificationsTitle}
              </p>
            )}
            <p
              id={bodyId}
              className="min-w-0 text-xs leading-snug text-foreground/80 wrap-break-word [overflow-wrap:anywhere]"
            >
              {description}
            </p>
            {consequence ? (
              <p className="min-w-0 font-hand text-xs leading-snug font-bold text-primary wrap-break-word">
                {consequence}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 @min-[30rem]:shrink-0 @min-[30rem]:flex-nowrap">
          {permission === 'unsupported' ? (
            <span className="inline-flex min-h-11 items-center rounded-full border border-border bg-paper px-3 font-hand text-xs font-bold text-muted-foreground">
              {section.browserNotificationsUnsupportedTag}
            </span>
          ) : permission === 'denied' ? (
            <span className="inline-flex min-h-11 items-center rounded-full border border-foreground/40 bg-paper px-3 font-hand text-xs font-bold text-foreground">
              {section.browserNotificationsBlocked}
            </span>
          ) : permission === 'default' ? (
            <Button
              type="button"
              className="min-h-11 px-4"
              disabled={requesting}
              aria-busy={requesting || undefined}
              aria-describedby={bodyId}
              onClick={onEnable}
            >
              {copy.notifications.promptAllow}
            </Button>
          ) : (
            <Switch
              className="after:-inset-x-3 after:-inset-y-3.5"
              id={NOTIFICATIONS_SWITCH_ID}
              aria-label={section.browserNotificationsTitle}
              aria-describedby={bodyId}
              checked={checked}
              onCheckedChange={onToggle}
            />
          )}
        </div>
      </div>
    </div>
  )
}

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
        <div className="flex min-w-0 flex-col gap-6">
          <ChatGroup
            title={section.groups.answerTitle}
            hint={section.groups.answerHint}
            swipeClass="bg-hl-1"
          >
            <ItemGroup className="gap-2.5">
              <SettingRow
                icon={<BrainIcon />}
                title={section.showReasoningTitle}
                description={
                  <ToggleConsequence
                    helper={pickLine(helpers.showReasoning, 'settings-show-reasoning')}
                    consequence={
                      showReasoning
                        ? section.consequences.showReasoningOn
                        : section.consequences.showReasoningOff
                    }
                  />
                }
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
                <ToneSamplePair value={copyTone} />
              </Field>
            </FieldGroup>
          </ChatGroup>

          <ChatGroup
            title={section.groups.flowTitle}
            hint={section.groups.flowHint}
            swipeClass="bg-hl-3"
          >
            <ItemGroup className="gap-2.5">
              <SettingRow
                icon={<MessageSquareIcon />}
                title={section.enterToSendTitle}
                description={
                  <ToggleConsequence
                    helper={pickLine(helpers.enterToSend, 'settings-enter-to-send-0')}
                    consequence={
                      enterToSend
                        ? section.consequences.enterToSendOn
                        : section.consequences.enterToSendOff
                    }
                  />
                }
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
                description={
                  <ToggleConsequence
                    helper={pickLine(helpers.suggestions, 'settings-suggestions-0')}
                    consequence={
                      suggestions
                        ? section.consequences.suggestionsOn
                        : section.consequences.suggestionsOff
                    }
                  />
                }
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
                icon={<BellIcon />}
                title={section.idleNudgesTitle}
                description={
                  <ToggleConsequence
                    helper={pickLine(helpers.idleNudges, 'settings-idle-nudges')}
                    consequence={
                      idleNudges
                        ? section.consequences.idleNudgesOn
                        : section.consequences.idleNudgesOff
                    }
                  />
                }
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
          </ChatGroup>

          <ChatGroup
            title={section.groups.notificationsTitle}
            hint={section.groups.notificationsHint}
            swipeClass="bg-hl-2"
          >
            <BrowserNotificationsNote
              permission={permission}
              checked={browserNotifications}
              requesting={requesting}
              onEnable={enableNotifications}
              onToggle={(checked) => update({ browserNotifications: checked })}
            />
          </ChatGroup>
        </div>
      </PageSection>
    </div>
  )
}
