// About.tsx, Settings › About (Task 8.3): app version (from /api/health with a
// safe fallback), read-only PROMPT_VERSION, credits, links and shortcuts.
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { BookOpenIcon, InfoIcon, SparklesIcon, TrendingUpIcon, UsersIcon } from 'lucide-react'
import { PROMPT_VERSION } from '@shared/prompt-version'
import { PageSection } from '@/components/layout/PageSection'
import { SettingRow } from '@/components/layout/SettingRow'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { ItemGroup } from '@/components/ui/item'
import { Kbd, KbdGroup } from '@/components/ui/kbd'
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'

/** Matches `DEFAULT_APP_VERSION` in `server/env.ts` when `/api/health` is unreachable. */
const APP_VERSION_FALLBACK = '0.1.0'

function readVersion(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null
  const version = (value as { version?: unknown }).version
  return typeof version === 'string' && version.trim().length > 0 ? version.trim() : null
}

export default function AboutSection() {
  const section = copy.settings.about
  const [version, setVersion] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch('/api/health', { signal: controller.signal })
        if (!response.ok) throw new Error('health failed')
        const payload: unknown = await response.json()
        const parsed = readVersion(payload)
        if (cancelled) return
        if (parsed) {
          setVersion(parsed)
        } else {
          setVersion(APP_VERSION_FALLBACK)
          setUnavailable(true)
        }
      } catch {
        if (cancelled) return
        setVersion(APP_VERSION_FALLBACK)
        setUnavailable(true)
      }
    })()
    return () => {
      cancelled = true
      controller.abort()
    }
  }, [])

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
            icon={<InfoIcon />}
            title={section.versionLabel}
            description={unavailable ? section.versionUnavailable : section.versionHelper}
            actions={
              version === null ? (
                <span className="inline-flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
                  <Spinner aria-hidden="true" />
                  {section.versionLoading}
                </span>
              ) : (
                <span className="font-mono text-sm font-semibold text-foreground">{version}</span>
              )
            }
          />
          <SettingRow
            icon={<SparklesIcon />}
            title={section.promptVersionLabel}
            description={section.promptVersionHelper}
            actions={
              <span className="font-mono text-sm font-semibold text-foreground">
                {PROMPT_VERSION}
              </span>
            }
          />
        </ItemGroup>
      </PageSection>

      <PageSection title={section.creditsTitle} className="gap-5">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="min-w-0 font-display text-lg wrap-break-word">
              {copy.common.logoLabel}
            </CardTitle>
            <CardDescription className="min-w-0 wrap-break-word">
              {section.creditsBody}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex min-w-0 flex-col gap-3 text-sm">
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-hand text-xs font-bold text-muted-foreground">
                {section.builtWithTitle}
              </span>
              <span className="min-w-0 wrap-break-word text-foreground">{section.builtWith}</span>
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="font-hand text-xs font-bold text-muted-foreground">
                {section.fontsTitle}
              </span>
              <span className="min-w-0 wrap-break-word text-foreground">{section.fonts}</span>
            </div>
            <p className="min-w-0 font-hand text-sm font-bold text-primary wrap-break-word">
              {section.madeWith}
            </p>
          </CardContent>
        </Card>
      </PageSection>

      <PageSection title={section.shortcutsTitle} className="gap-5">
        <ItemGroup className="gap-2.5">
          <SettingRow
            title={section.shortcutSearch}
            actions={
              <KbdGroup>
                <Kbd>{copy.settings.keys.metaK}</Kbd>
                <Kbd>{copy.settings.keys.ctrlK}</Kbd>
              </KbdGroup>
            }
          />
          <SettingRow
            title={section.shortcutSettings}
            actions={
              <KbdGroup>
                <Kbd>{copy.settings.keys.metaComma}</Kbd>
                <Kbd>{copy.settings.keys.ctrlComma}</Kbd>
              </KbdGroup>
            }
          />
        </ItemGroup>
      </PageSection>

      <PageSection title={section.linksTitle} className="gap-5">
        <div className="flex min-w-0 flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            nativeButton={false}
            render={<Link to="/characters" />}
          >
            <UsersIcon data-icon="inline-start" aria-hidden="true" />
            {section.links.characters}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            nativeButton={false}
            render={<Link to="/library" />}
          >
            <BookOpenIcon data-icon="inline-start" aria-hidden="true" />
            {section.links.library}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            nativeButton={false}
            render={<Link to="/progress" />}
          >
            <TrendingUpIcon data-icon="inline-start" aria-hidden="true" />
            {section.links.progress}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            nativeButton={false}
            render={<Link to="/" />}
          >
            {section.links.home}
          </Button>
        </div>
      </PageSection>
    </>
  )
}
