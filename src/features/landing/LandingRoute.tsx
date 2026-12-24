// Public landing page at `/`, inspired by dusk.bot's editorial layout rhythm
// (giant centred type, rounded staged product window, soft bento cards, pixel
// scenes) rebuilt with original NiNiExamBuddy copy, art and Rough Copy palette.
// The app itself lives at `/chat` and `/c/:threadId`.
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigation } from 'react-router'
import { motion } from 'motion/react'
import {
  ArrowRightIcon,
  ArrowUpRightIcon,
  LoaderCircleIcon,
  MenuIcon,
  ShieldCheckIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { NiniCat, type NiniCatHandle } from '@/components/brand/NiniCat'
import { MAKER_URL } from '@/lib/links'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { useVoicePlayer } from '@/features/voice/player'
import { DashboardDemo } from './DashboardDemo'
import { LandingDemoProvider } from './LandingDemoProvider'
import { BackToTop, LandingMarquee, ScrollProgress } from './LandingFx'
import { ToolsSection } from './LandingBento'
import { VoiceSection } from './VoiceSection'
import { LandingDayScene } from './LandingScenes'
import { SelfLearnSection } from './SelfLearnSection'
import { GithubStarLink, PixelFlower, PixelSparkle, SquiggleDoodle } from './LandingBits'
import {
  AudienceSection,
  FaqSection,
  FinalCtaSection,
  ModesSection,
  PrivacySection,
  StatementSection,
  StepsSection,
  TeachersSection,
} from './LandingSections'
import './landing.css'

function HeroCat() {
  const catRef = useRef<NiniCatHandle>(null)
  return (
    <button
      type="button"
      aria-label={copy.niniCat.trickAria}
      onClick={(event) => {
        catRef.current?.interact(event.clientX, event.clientY)
        haptic('tap')
      }}
      className="relative mx-[0.06em] inline-flex h-[0.88em] w-[0.88em] shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border-[0.055em] border-ld-ink bg-ld-lemon align-[-0.12em] shadow-[0.045em_0.045em_0_var(--ld-ink)] transition-transform duration-200 hover:-rotate-6 active:scale-95"
    >
      <NiniCat ref={catRef} mood="smug" track className="pointer-events-none" />
    </button>
  )
}

function LandingWordmark() {
  return (
    <span className="flex min-w-0 items-baseline gap-1">
      <span className="font-display text-[19px] leading-none text-ld-ink sm:text-[24px]">
        NiNi
      </span>
      <span className="font-sans text-base leading-none font-extrabold tracking-[-0.055em] text-ld-ink sm:text-xl">
        ExamBuddy
      </span>
    </span>
  )
}

const NAV_LINKS = [
  { href: '#kaise', label: copy.landing.nav.howItWorks },
  { href: '#tools', label: copy.landing.nav.tools },
  { href: '#voice', label: copy.landing.nav.voice },
  { href: '#self-learning', label: copy.landing.nav.selfLearn },
  { href: '#teachers', label: copy.landing.nav.teachers },
  { href: '#faq', label: copy.landing.nav.faq },
] as const

const NAV_ACCENTS = ['bg-ld-pink', 'bg-ld-lemon', 'bg-ld-sky', 'bg-ld-mint'] as const

function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [activeHref, setActiveHref] = useState<string | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const prefetchedRef = useRef(false)
  const navigation = useNavigation()
  const chatPending =
    navigation.state === 'loading' && navigation.location?.pathname === '/chat'

  // Warm the lazy auth and chat chunks as soon as someone reaches for the CTA,
  // so the first click opens promptly instead of looking unresponsive.
  const prefetchChatRoute = () => {
    if (prefetchedRef.current) return
    prefetchedRef.current = true
    void Promise.allSettled([
      import('@/features/auth/AuthLayout'),
      import('@/features/auth/RequireAuth'),
      import('@/features/auth/LoginRoute'),
      import('@/features/chat/ChatRoute'),
    ])
  }

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      window.requestAnimationFrame(() => menuButtonRef.current?.focus())
    }
    const onResize = () => {
      if (window.innerWidth >= 1280) setMenuOpen(false)
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target) || menuButtonRef.current?.contains(target)) return
      setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuOpen])

  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      let current: string | null = null
      let nearestTop = Number.NEGATIVE_INFINITY
      for (const link of NAV_LINKS) {
        const section = document.querySelector<HTMLElement>(link.href)
        if (!section) continue
        const top = section.getBoundingClientRect().top
        if (top <= 180 && top > nearestTop) {
          nearestTop = top
          current = link.href
        }
      }
      setActiveHref((previous) => (previous === current ? previous : current))
    }
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      if (frame !== 0) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  return (
    <header
      data-slot="landing-header"
      className="sticky top-0 z-40 bg-[linear-gradient(180deg,var(--ld-bg)_0%,rgba(251,250,246,0.92)_68%,rgba(251,250,246,0)_100%)] px-3 pt-3 pb-3 sm:px-5 sm:pt-4 sm:pb-4"
    >
      <div className="ld-wrap ld-wrap-wide relative">
        <div className="flex h-16 items-center justify-between gap-2 rounded-[22px] border-2 border-ld-ink bg-[#fffdf8]/95 px-2.5 shadow-[4px_4px_0_var(--ld-ink),0_22px_44px_-30px_rgba(10,20,50,0.5)] backdrop-blur-md sm:h-[68px] sm:rounded-full sm:px-3.5">
          <Link
            to="/"
            aria-label={copy.landing.nav.homeAria}
            className="group inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full pr-1"
          >
            <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-ld-lemon shadow-[2px_2px_0_var(--ld-ink)] transition-transform duration-200 group-hover:-rotate-6 sm:size-11">
              <NiniCat mood="idle" track className="pointer-events-none" />
              <span
                aria-hidden="true"
                className="absolute top-0.5 right-0.5 size-2.5 rounded-full border border-ld-ink bg-ld-pink"
              />
            </span>
            <span className="hidden font-display text-xl leading-none text-ld-ink min-[360px]:inline min-[480px]:hidden">
              NiNi
            </span>
            <span className="hidden min-[480px]:flex">
              <LandingWordmark />
            </span>
          </Link>

          <nav
            aria-label={copy.landing.nav.ariaLabel}
            className="hidden items-center gap-0.5 rounded-full border border-ld-line bg-ld-card/85 p-1 xl:flex"
          >
            {NAV_LINKS.map((link) => {
              const active = activeHref === link.href
              return (
                <a
                  key={link.href}
                  href={link.href}
                  aria-current={active ? 'location' : undefined}
                  onClick={() => setActiveHref(link.href)}
                  className={cn(
                    'inline-flex min-h-10 items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-150',
                    active
                      ? 'bg-white text-ld-ink shadow-[0_2px_0_rgba(23,22,28,0.14)]'
                      : 'text-ld-ink/70 hover:bg-white/80 hover:text-ld-ink',
                  )}
                >
                  {link.label}
                </a>
              )
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/chat"
              onPointerEnter={prefetchChatRoute}
              onPointerDown={prefetchChatRoute}
              onTouchStart={prefetchChatRoute}
              onFocus={prefetchChatRoute}
              aria-busy={chatPending ? true : undefined}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border-2 border-ld-ink bg-ld-ink px-3 text-[13px] font-bold text-white shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-[#2c2a36] active:translate-y-0 motion-reduce:transition-none sm:px-4 sm:text-sm"
            >
              {chatPending ? (
                <LoaderCircleIcon
                  aria-hidden="true"
                  className="size-4 animate-spin motion-reduce:animate-none"
                />
              ) : null}
              {chatPending ? copy.landing.nav.opening : copy.landing.nav.openChat}
              {chatPending ? null : (
                <ArrowUpRightIcon aria-hidden="true" className="size-4" />
              )}
            </Link>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((value) => !value)}
              aria-expanded={menuOpen}
              aria-controls="landing-mobile-menu"
              aria-haspopup="true"
              aria-label={menuOpen ? copy.landing.nav.menuClose : copy.landing.nav.menuOpen}
              className="inline-flex size-11 items-center justify-center rounded-full border-2 border-ld-ink bg-white text-ld-ink shadow-[2px_2px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-ld-lemon active:translate-y-0 xl:hidden"
            >
              {menuOpen ? (
                <XIcon aria-hidden="true" className="size-5" />
              ) : (
                <MenuIcon aria-hidden="true" className="size-5" />
              )}
            </button>
          </div>
        </div>

        {menuOpen ? (
          <div
            ref={menuRef}
            id="landing-mobile-menu"
            data-slot="landing-mobile-menu"
            className="ld-menu-in absolute inset-x-0 top-[calc(100%+0.6rem)] z-50 max-h-[calc(100dvh-5.5rem)] overflow-y-auto overscroll-contain rounded-[24px] border-2 border-ld-ink bg-[#fffdf8] p-3 shadow-[4px_4px_0_var(--ld-ink),0_28px_50px_-28px_rgba(10,20,50,0.45)] xl:hidden"
          >
            <nav aria-label={copy.landing.nav.ariaLabel} className="flex flex-col">
              {NAV_LINKS.map((link, index) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => {
                    setActiveHref(link.href)
                    setMenuOpen(false)
                  }}
                  className="flex min-h-12 items-center gap-3 rounded-2xl px-3 text-base font-semibold text-ld-ink transition-colors hover:bg-ld-card"
                >
                  <span
                    aria-hidden="true"
                    className={cn('size-2.5 shrink-0 rounded-full', NAV_ACCENTS[index % NAV_ACCENTS.length])}
                  />
                  {link.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2 border-t border-ld-line pt-3">
              <Link
                to="/chat"
                onClick={() => setMenuOpen(false)}
                onPointerEnter={prefetchChatRoute}
                onPointerDown={prefetchChatRoute}
                onTouchStart={prefetchChatRoute}
                onFocus={prefetchChatRoute}
                className="ld-btn ld-btn-primary min-h-12 w-full"
              >
                {copy.landing.nav.openChat}
                <ArrowUpRightIcon aria-hidden="true" className="size-4" />
              </Link>
              <p className="min-w-0 text-center font-hand text-xs leading-snug font-bold text-ld-muted">
                {copy.landing.nav.loginNote}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  )
}

function HeroSection({ startTo, startLabel }: { startTo: string; startLabel: string }) {
  const h = copy.landing.hero
  const { reduced } = useMotionPrefs()
  return (
    <section data-slot="landing-hero" className="relative pt-8 pb-0 sm:pt-10 md:pt-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <PixelSparkle tone="pink" className="ld-float absolute top-28 left-[5%] hidden size-6 xl:block" />
        <PixelFlower tone="lemon" center="pink" className="ld-float ld-float-slow absolute top-44 right-[5%] hidden size-9 xl:block" />
        <SquiggleDoodle tone="var(--ld-sky)" className="absolute bottom-[48%] left-[7%] hidden h-3 w-20 rotate-[-12deg] xl:block" />
        <PixelSparkle tone="sky" className="ld-float absolute right-[9%] bottom-[40%] hidden size-4 xl:block" />
      </div>
      <div className="ld-wrap flex flex-col items-center text-center">
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-2xl border border-ld-line bg-white px-4 py-2 text-[11px] leading-none font-medium text-ld-ink/70 sm:flex-nowrap sm:rounded-full sm:text-[13px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ld-ink">
            <span
              aria-hidden="true"
              className="size-2 animate-pulse rounded-full bg-ld-blue"
            />
            {h.eyebrow}
          </span>
          <span aria-hidden="true" className="hidden h-3 w-px bg-ld-line sm:block" />
          <span className="whitespace-nowrap">{h.status.join(' · ')}</span>
        </div>

        <h1 className="mx-auto mt-5 max-w-5xl text-[clamp(40px,6.9vw,92px)] leading-[0.92] font-semibold tracking-[-0.06em] text-ld-ink sm:mt-6">
          <span className="block">{h.titleTop}</span>
          <span className="block">
            {h.titleMid} <HeroCat />{' '}
            <span className="ld-underline-swipe">{h.titleBottom}</span>
          </span>
        </h1>

        <p className="ld-body mx-auto mt-4 max-w-2xl text-center sm:mt-5 sm:text-[18px]">
          {h.subtitle}
        </p>
        <p className="mx-auto mt-1.5 max-w-2xl text-center text-sm leading-relaxed text-ld-muted sm:text-base">
          {h.forEveryone}
        </p>

        <div className="mt-6 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row">
          <Link to={startTo} className="ld-btn ld-btn-primary w-full max-w-xs sm:w-auto">
            {startLabel}
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
          <a href="#tools" className="ld-btn ld-btn-secondary w-full max-w-xs sm:w-auto">
            {h.browseTools}
          </a>
        </div>
        <p className="mt-3 font-mono text-[11px] font-medium tracking-wide text-ld-muted sm:text-xs">
          {h.hint}
        </p>
      </div>

      <div className="ld-wrap ld-wrap-wide mt-7 sm:mt-8">
        <motion.div
          data-slot="landing-hero-stage"
          initial={reduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          className="ld-sky-day relative scroll-mt-28 overflow-hidden rounded-[28px] border-2 border-ld-ink px-2.5 pt-2.5 pb-6 shadow-[0_32px_76px_-38px_rgba(10,50,110,0.58)] sm:rounded-[36px] sm:px-5 sm:pt-5 sm:pb-8 md:px-8 md:pt-6 md:pb-10"
        >
          <LandingDayScene className="pointer-events-none absolute inset-0 h-full w-full" />
          <div className="relative">
            <DashboardDemo />
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function FooterColumn({
  title,
  links,
}: {
  title: string
  links: readonly { label: string; to?: string; href?: string }[]
}) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[11px] font-semibold tracking-[0.12em] text-white/50 uppercase">
        {title}
      </p>
      <ul className="mt-3.5 flex flex-col gap-0.5">
        {links.map((link) => {
          const className =
            'group inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-medium text-white/75 transition-[color,transform] duration-150 hover:translate-x-0.5 hover:text-ld-lemon'
          const marker = (
            <span
              aria-hidden="true"
              className="size-1 shrink-0 rounded-full bg-white/30 transition-colors duration-150 group-hover:bg-ld-lemon"
            />
          )
          return (
            <li key={link.label}>
              {link.to ? (
                <Link to={link.to} className={className}>
                  {marker}
                  {link.label}
                </Link>
              ) : (
                <a href={link.href} className={className}>
                  {marker}
                  {link.label}
                </a>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

const COPYRIGHT_YEAR = new Date().getFullYear()

function LandingFooter() {
  const f = copy.landing.footer
  return (
    <footer
      data-slot="landing-footer"
      className="ld-footer-surface relative overflow-hidden text-white"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <PixelSparkle tone="lemon" className="ld-float absolute top-10 right-[12%] hidden size-5 md:block" />
        <PixelSparkle tone="pink" className="ld-float ld-float-slow absolute top-24 right-[28%] hidden size-3.5 lg:block" />
        <PixelFlower tone="sky" center="lemon" className="ld-float ld-float-slow absolute bottom-24 left-[46%] hidden size-7 lg:block" />
        <SquiggleDoodle
          tone="var(--ld-mint)"
          className="absolute top-14 left-[8%] hidden h-3 w-20 -rotate-6 opacity-60 xl:block"
        />
      </div>

      <div className="ld-wrap relative py-14 sm:py-16">
        <div className="grid min-w-0 gap-10 lg:grid-cols-[1.35fr_0.68fr_0.68fr_0.62fr] lg:gap-8">
          <div className="min-w-0">
            <Link
              to="/"
              aria-label={copy.landing.nav.homeAria}
              className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full"
            >
              <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-white/85 bg-ld-lemon shadow-[2px_2px_0_rgba(255,255,255,0.28)]">
                <NiniCat mood="idle" track className="pointer-events-none" />
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 right-0.5 size-2.5 rounded-full border border-ld-ink bg-ld-pink"
                />
              </span>
              <span className="flex min-w-0 items-baseline gap-1">
                <span className="font-display text-[24px] leading-none text-white">NiNi</span>
                <span className="font-sans text-xl leading-none font-extrabold tracking-[-0.055em] text-white">
                  ExamBuddy
                </span>
              </span>
            </Link>

            <p className="mt-4 font-hand text-xl leading-tight font-bold text-ld-lemon">
              {f.tagline}
            </p>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/70">
              {f.description}
            </p>

            <div className="mt-5 flex min-w-0 flex-wrap gap-2">
              <span className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white">
                <ShieldCheckIcon aria-hidden="true" className="size-3.5 shrink-0 text-ld-mint" />
                {f.badges.data}
              </span>
            </div>

            <div className="mt-5 flex min-w-0 flex-wrap items-center gap-2">
              <GithubStarLink className="border-white/85 bg-white/10 text-white shadow-[2px_2px_0_rgba(255,255,255,0.24)] hover:bg-ld-lemon hover:text-ld-ink" />
            </div>
          </div>

          <FooterColumn
            title={f.productTitle}
            links={[
              { label: f.links.chat, to: '/chat' },
              { label: f.links.library, to: '/library' },
              { label: f.links.flashcards, to: '/flashcards' },
              { label: f.links.characters, to: '/characters' },
              { label: f.links.progress, to: '/progress' },
            ]}
          />
          <FooterColumn
            title={f.exploreTitle}
            links={[
              { label: f.explore.how, href: '#kaise' },
              { label: f.explore.tools, href: '#tools' },
              { label: f.explore.voice, href: '#voice' },
              { label: f.explore.selfLearn, href: '#self-learning' },
              { label: f.explore.teachers, href: '#teachers' },
              { label: f.explore.privacy, href: '#privacy' },
              { label: f.explore.faq, href: '#faq' },
            ]}
          />
          <FooterColumn
            title={f.accountTitle}
            links={[
              { label: f.account.login, to: '/login' },
              { label: f.account.signup, to: '/login' },
              { label: f.account.intro, to: '/welcome' },
              { label: f.account.settings, to: '/settings' },
            ]}
          />
        </div>

        <div className="mt-11 flex flex-col gap-4 border-t border-white/15 pt-5">
          <div className="flex flex-col items-center gap-2 text-center text-xs text-white/55 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:items-center sm:gap-3">
            <p className="text-center sm:text-left">
              {f.copyright.replace('{year}', String(COPYRIGHT_YEAR))}
            </p>
            <p className="text-center font-hand text-sm font-bold text-white/75">{f.note}</p>
            <p className="text-center font-hand text-sm leading-snug font-bold text-white/75 sm:text-right">
              {f.madeWith}
            </p>
          </div>
          <p className="text-center text-xs font-semibold text-white/60">
            {f.builtWith}{' '}
            <a
              href={MAKER_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={f.makerAria}
              data-slot="landing-maker-link"
              className="rounded-sm font-bold text-white underline decoration-white/35 underline-offset-4 transition-colors hover:text-ld-lemon hover:decoration-ld-lemon focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ld-lemon"
            >
              {f.makerName}
            </a>
          </p>
        </div>
      </div>
    </footer>
  )
}

export default function LandingRoute() {
  const onboarding = useSettings((state) => state.onboarding)
  const startTo = onboarding === 'pending' ? '/welcome' : '/chat'
  const startLabel =
    onboarding === 'pending' ? copy.landing.hero.start : copy.landing.hero.startReturning

  // Leaving the landing page stops any playing character voice sample.
  useEffect(() => {
    return () => {
      useVoicePlayer.getState().stop()
    }
  }, [])

  return (
    <div data-slot="landing" data-theme="rough-copy" className="landing">
      <LandingDemoProvider>
        <ScrollProgress />
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ld-ink focus:px-4 focus:text-sm focus:font-semibold focus:text-white"
        >
          {copy.common.skipToContent}
        </a>
        <LandingHeader />
        <main id="main-content">
          <HeroSection startTo={startTo} startLabel={startLabel} />
          <LandingMarquee />
          <StatementSection />
          <ToolsSection />
          <VoiceSection />
          <SelfLearnSection />
          <TeachersSection />
          <AudienceSection />
          <ModesSection />
          <PrivacySection />
          <StepsSection />
          <FaqSection />
          <FinalCtaSection startTo={startTo} startLabel={startLabel} />
        </main>
        <LandingFooter />
        <BackToTop />
      </LandingDemoProvider>
    </div>
  )
}
