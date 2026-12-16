// Public landing page at `/`, inspired by dusk.bot's editorial layout rhythm
// (giant centred type, rounded staged product window, soft bento cards, pixel
// scenes) rebuilt with original NiNiExamBuddy copy, art and Rough Copy palette.
// The app itself lives at `/chat` and `/c/:threadId`.
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import { ArrowRightIcon, ArrowUpRightIcon, MenuIcon, XIcon } from 'lucide-react'
import { copy } from '@/copy'
import { NiniCat, type NiniCatHandle } from '@/components/brand/NiniCat'
import { haptic, useMotionPrefs } from '@/lib/motion'
import { useSettings } from '@/stores/settings'
import { HeroDemo } from './HeroDemo'
import { LandingDayScene } from './LandingScenes'
import {
  AudienceSection,
  FaqSection,
  FinalCtaSection,
  ModesSection,
  PrivacySection,
  StatementSection,
  StepsSection,
  TeachersSection,
  ToolsSection,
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
      <span className="font-display text-[21px] leading-none text-ld-ink sm:text-[24px]">
        NiNi
      </span>
      <span className="font-sans text-lg leading-none font-extrabold tracking-[-0.055em] text-ld-ink sm:text-xl">
        ExamBuddy
      </span>
    </span>
  )
}

const NAV_LINKS = [
  { href: '#kaise', label: copy.landing.nav.howItWorks },
  { href: '#tools', label: copy.landing.nav.tools },
  { href: '#teachers', label: copy.landing.nav.teachers },
  { href: '#faq', label: copy.landing.nav.faq },
] as const

function LandingHeader() {
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', onResize)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', onResize)
    }
  }, [menuOpen])

  return (
    <header
      data-slot="landing-header"
      className="sticky top-0 z-40 border-b border-ld-line/70 bg-ld-bg/88 backdrop-blur-md"
    >
      <div className="ld-wrap relative flex h-16 items-center justify-between gap-3 sm:h-[72px]">
        <Link
          to="/"
          aria-label={copy.landing.nav.homeAria}
          className="group inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full"
        >
          <span className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-ld-lemon shadow-[2px_2px_0_var(--ld-ink)] transition-transform duration-200 group-hover:-rotate-6 sm:size-10">
            <NiniCat mood="idle" track className="pointer-events-none" />
          </span>
          <LandingWordmark />
        </Link>

        <nav
          aria-label={copy.landing.nav.ariaLabel}
          className="hidden items-center gap-0.5 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center rounded-full px-3.5 text-sm font-medium text-ld-ink/70 transition-colors duration-150 hover:bg-ld-card hover:text-ld-ink"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            to="/chat"
            className="hidden min-h-11 items-center gap-1.5 rounded-full bg-ld-ink px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#2c2a36] sm:inline-flex"
          >
            {copy.landing.nav.openChat}
            <ArrowUpRightIcon aria-hidden="true" className="size-4" />
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
            aria-label={menuOpen ? copy.landing.nav.menuClose : copy.landing.nav.menuOpen}
            className="inline-flex size-11 items-center justify-center rounded-full border border-ld-line bg-white text-ld-ink transition-colors hover:bg-ld-card md:hidden"
          >
            {menuOpen ? (
              <XIcon aria-hidden="true" className="size-5" />
            ) : (
              <MenuIcon aria-hidden="true" className="size-5" />
            )}
          </button>
        </div>

        {menuOpen ? (
          <div
            id="landing-mobile-menu"
            data-slot="landing-mobile-menu"
            className="absolute inset-x-0 top-full border-y border-ld-line bg-ld-bg px-4 pt-2 pb-4 shadow-[0_22px_36px_-24px_rgba(10,20,50,0.35)] md:hidden"
          >
            <nav aria-label={copy.landing.nav.ariaLabel} className="flex flex-col">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMenuOpen(false)}
                  className="flex min-h-12 items-center rounded-xl px-3 text-base font-medium text-ld-ink transition-colors hover:bg-ld-card"
                >
                  {link.label}
                </a>
              ))}
            </nav>
            <Link
              to="/chat"
              onClick={() => setMenuOpen(false)}
              className="ld-btn ld-btn-primary mt-3 min-h-12 w-full"
            >
              {copy.landing.nav.openChat}
              <ArrowUpRightIcon aria-hidden="true" className="size-4" />
            </Link>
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
    <section data-slot="landing-hero" className="relative pt-12 pb-0 sm:pt-16 md:pt-20">
      <div className="ld-wrap flex flex-col items-center text-center">
        <div className="inline-flex max-w-full flex-wrap items-center justify-center gap-x-2.5 gap-y-1.5 rounded-2xl border border-ld-line bg-white px-4 py-2.5 text-[11px] leading-none font-medium text-ld-ink/70 sm:flex-nowrap sm:rounded-full sm:text-[13px]">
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

        <h1 className="mx-auto mt-7 max-w-5xl text-[clamp(42px,7.8vw,106px)] leading-[0.92] font-semibold tracking-[-0.06em] text-ld-ink sm:mt-8">
          <span className="block">{h.titleTop}</span>
          <span className="block">
            {h.titleMid} <HeroCat />{' '}
            <span className="ld-underline-swipe">{h.titleBottom}</span>
          </span>
        </h1>

        <p className="ld-body mx-auto mt-6 max-w-2xl text-center sm:mt-7 sm:text-[20px]">
          {h.subtitle}
        </p>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm leading-relaxed text-ld-muted sm:text-base">
          {h.forEveryone}
        </p>

        <div className="mt-8 flex w-full flex-col items-center justify-center gap-3 sm:mt-9 sm:w-auto sm:flex-row">
          <Link to={startTo} className="ld-btn ld-btn-primary w-full max-w-xs sm:w-auto">
            {startLabel}
            <ArrowRightIcon aria-hidden="true" className="size-4" />
          </Link>
          <a href="#tools" className="ld-btn ld-btn-secondary w-full max-w-xs sm:w-auto">
            {h.browseTools}
          </a>
        </div>
        <p className="mt-4 font-mono text-[11px] font-medium tracking-wide text-ld-muted sm:text-xs">
          {h.hint}
        </p>
      </div>

      <div className="ld-wrap ld-wrap-wide mt-10 sm:mt-12">
        <motion.div
          data-slot="landing-hero-stage"
          initial={reduced ? false : { opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduced ? 0 : 0.55, ease: [0.22, 1, 0.36, 1], delay: 0.08 }}
          className="ld-sky-day relative overflow-hidden rounded-[28px] border-2 border-ld-ink px-2.5 pt-2.5 pb-8 shadow-[0_32px_76px_-38px_rgba(10,50,110,0.58)] sm:rounded-[36px] sm:px-5 sm:pt-5 sm:pb-12 md:px-8 md:pt-8 md:pb-16"
        >
          <LandingDayScene className="pointer-events-none absolute inset-0 h-full w-full" />
          <div className="relative">
            <HeroDemo />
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
      <p className="font-mono text-[11px] font-semibold tracking-[0.08em] text-ld-muted uppercase">
        {title}
      </p>
      <ul className="mt-4 flex flex-col gap-1.5">
        {links.map((link) => (
          <li key={link.label}>
            {link.to ? (
              <Link
                to={link.to}
                className="inline-flex min-h-9 items-center text-sm font-medium text-ld-ink/75 transition-colors hover:text-ld-ink"
              >
                {link.label}
              </Link>
            ) : (
              <a
                href={link.href}
                className="inline-flex min-h-9 items-center text-sm font-medium text-ld-ink/75 transition-colors hover:text-ld-ink"
              >
                {link.label}
              </a>
            )}
          </li>
        ))}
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
      className="border-t border-ld-line bg-ld-bg"
    >
      <div className="ld-wrap py-12 sm:py-16">
        <div className="grid min-w-0 gap-10 md:grid-cols-[1.3fr_0.8fr_0.8fr_0.8fr]">
          <div className="min-w-0">
            <Link
              to="/"
              aria-label={copy.landing.nav.homeAria}
              className="inline-flex min-h-11 items-center gap-2 rounded-full"
            >
              <span className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ld-ink bg-ld-lemon shadow-[2px_2px_0_var(--ld-ink)]">
                <NiniCat mood="idle" track className="pointer-events-none" />
              </span>
              <LandingWordmark />
            </Link>
            <p className="mt-3 font-hand text-base font-bold">{f.tagline}</p>
            <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-ld-muted">
              {f.description}
            </p>
          </div>
          <FooterColumn
            title={f.appTitle}
            links={[
              { label: f.links.chat, to: '/chat' },
              { label: f.links.library, to: '/library' },
              { label: f.links.characters, to: '/characters' },
              { label: f.links.progress, to: '/progress' },
            ]}
          />
          <FooterColumn
            title={f.exploreTitle}
            links={[
              { label: f.explore.how, href: '#kaise' },
              { label: f.explore.tools, href: '#tools' },
              { label: f.explore.teachers, href: '#teachers' },
              { label: f.explore.faq, href: '#faq' },
            ]}
          />
          <FooterColumn
            title={f.startTitle}
            links={[
              { label: f.start.intro, to: '/welcome' },
              { label: f.start.chat, to: '/chat' },
            ]}
          />
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t border-ld-line pt-5 text-xs text-ld-muted sm:flex-row sm:items-center sm:justify-between">
          <p>{f.copyright.replace('{year}', String(COPYRIGHT_YEAR))}</p>
          <p className="font-hand text-sm font-bold">{f.note}</p>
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

  return (
    <div data-slot="landing" data-theme="rough-copy" className="landing">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-full focus:bg-ld-ink focus:px-4 focus:text-sm focus:font-semibold focus:text-white"
      >
        {copy.common.skipToContent}
      </a>
      <LandingHeader />
      <main id="main-content">
        <HeroSection startTo={startTo} startLabel={startLabel} />
        <StatementSection />
        <ToolsSection />
        <TeachersSection />
        <AudienceSection />
        <ModesSection />
        <PrivacySection />
        <StepsSection />
        <FaqSection />
        <FinalCtaSection startTo={startTo} startLabel={startLabel} />
      </main>
      <LandingFooter />
    </div>
  )
}
