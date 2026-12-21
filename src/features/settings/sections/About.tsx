// About.tsx, Settings › About (Task 8.3): app version (from /api/health with a
// safe fallback), read-only PROMPT_VERSION, credits, links and shortcuts.
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAuth0 } from '@auth0/auth0-react'
import {
  ArrowUpRightIcon,
  BookOpenIcon,
  GlobeIcon,
  InfoIcon,
  SparklesIcon,
  TrendingUpIcon,
  UserIcon,
  UsersIcon,
} from 'lucide-react'
import { PROMPT_VERSION } from '@shared/prompt-version'
import { PageSection } from '@/components/layout/PageSection'
import { GithubMark } from '@/components/brand/GithubMark'
import { Mascot } from '@/components/brand/Mascot'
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
import { Spinner } from '@/components/ui/spinner'
import { copy } from '@/copy'
import { apiUrl } from '@/lib/api-base'
import { usePlatform } from '@/lib/platform'
import { GITHUB_REPO_URL, MAKER_URL } from '@/lib/links'
import { ShortcutsList } from '@/features/shell/ShortcutsList'

/** Matches `DEFAULT_APP_VERSION` in `server/env.ts` when `/api/health` is unreachable. */
const APP_VERSION_FALLBACK = '0.1.0'

function readVersion(value: unknown): string | null {
  if (typeof value !== 'object' || value === null) return null
  const version = (value as { version?: unknown }).version
  return typeof version === 'string' && version.trim().length > 0 ? version.trim() : null
}

/** Warm creator paper note with the existing website and GitHub star links (Task 10.5). */
export function AboutCreatorNote() {
  const section = copy.settings.about
  return (
    <div
      data-slot="about-creator-note"
      className="@container relative min-w-0 rounded-[6px] border-2 border-foreground/80 bg-sticky p-4 text-foreground shadow-ink sm:p-5"
    >
      <span
        aria-hidden="true"
        data-slot="about-creator-note-tape"
        className="pointer-events-none absolute -top-2 left-6 h-4 w-16 -rotate-2 rounded-[2px] border border-foreground/25 bg-hl-3/80"
      />
      <div className="flex min-w-0 flex-col gap-4 @md:flex-row @md:items-start @md:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <Mascot size="lg" mood="smug" interactive className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="min-w-0 font-hand text-xs font-bold text-muted-foreground wrap-break-word">
              {section.makerEyebrow}
            </p>
            <p className="mt-0.5 min-w-0 font-display text-lg leading-tight text-foreground wrap-break-word">
              {section.makerHeading}
            </p>
            <p className="mt-1.5 min-w-0 text-sm leading-relaxed text-foreground wrap-break-word">
              {section.makerBody}
            </p>
          </div>
        </div>
        <div className="flex min-w-0 shrink-0 flex-wrap gap-2 @md:flex-col @md:items-stretch">
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-foreground/60 bg-paper text-foreground"
            nativeButton={false}
            render={
              <a
                href={MAKER_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={section.makerCtaAria}
              />
            }
          >
            <GlobeIcon data-icon="inline-start" aria-hidden="true" />
            {section.makerCta}
            <ArrowUpRightIcon aria-hidden="true" className="size-3.5" />
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 border-foreground/60 bg-paper text-foreground"
            nativeButton={false}
            render={
              <a
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={section.githubCtaAria}
              />
            }
          >
            <GithubMark className="size-4" />
            {section.githubCta}
          </Button>
        </div>
      </div>
      <p className="mt-3 min-w-0 font-hand text-sm font-bold text-primary wrap-break-word">
        {section.madeWith}
      </p>
    </div>
  )
}

export default function AboutSection() {
  const section = copy.settings.about
  const { user } = useAuth0()
  const accountEmail = user?.email?.trim() || null
  const [version, setVersion] = useState<string | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const platform = usePlatform()

  useEffect(() => {
    let cancelled = false
    const controller = new AbortController()
    void (async () => {
      try {
        const response = await fetch(apiUrl('/api/health'), { signal: controller.signal })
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
            icon={<UserIcon />}
            title={section.accountLabel}
            description={section.accountHelper}
            actions={
              <span
                className="min-w-0 max-w-full truncate text-sm font-semibold text-foreground"
                title={accountEmail ?? undefined}
              >
                {accountEmail ?? copy.auth.account.fallbackEmail}
              </span>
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
          </CardContent>
        </Card>
      </PageSection>

      <PageSection title={section.makerTitle} className="gap-5">
        <AboutCreatorNote />
      </PageSection>

      <PageSection
        title={platform.desktop ? copy.shortcuts.title : copy.shortcuts.touchTitle}
        description={copy.shortcuts.description}
        className="gap-5"
      >
        <ShortcutsList columns />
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
            render={<Link to="/chat" />}
          >
            {section.links.home}
          </Button>
        </div>
      </PageSection>
    </>
  )
}
