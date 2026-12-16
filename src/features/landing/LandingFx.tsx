// Page-level landing polish: scroll progress, back-to-top and pointer-driven
// spotlight/tilt hooks. Every motion stays subtle and reduced-motion aware.
import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react'
import { ArrowUpIcon } from 'lucide-react'
import { cn } from 'cn'
import { copy } from '@/copy'
import { haptic, useMotionPrefs } from '@/lib/motion'

export function ScrollProgress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 170,
    damping: 28,
    restDelta: 0.001,
  })
  return (
    <motion.div
      aria-hidden="true"
      data-slot="landing-scroll-progress"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[70] h-[3px] origin-left bg-[linear-gradient(90deg,var(--ld-blue)_0%,var(--ld-lemon)_55%,var(--ld-pink)_100%)]"
    />
  )
}

export function BackToTop() {
  const [visible, setVisible] = useState(false)
  const { reduced } = useMotionPrefs()

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 760)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <AnimatePresence>
      {visible ? (
        <motion.button
          key="back-to-top"
          type="button"
          data-slot="landing-back-to-top"
          aria-label={copy.landing.nav.backToTop}
          initial={reduced ? false : { opacity: 0, y: 14, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.9 }}
          transition={{ duration: reduced ? 0 : 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={() => {
            haptic('tap')
            window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })
          }}
          className="group fixed right-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-40 inline-flex min-h-11 items-center gap-2 rounded-full border-2 border-ld-ink bg-ld-lemon px-4 text-sm font-bold text-ld-ink shadow-[3px_3px_0_var(--ld-ink)] transition-[transform,background-color] duration-150 hover:-translate-y-0.5 hover:bg-white active:translate-y-0"
        >
          <ArrowUpIcon
            aria-hidden="true"
            className="size-4 transition-transform duration-200 group-hover:-translate-y-0.5"
          />
          <span>{copy.landing.nav.backToTop}</span>
        </motion.button>
      ) : null}
    </AnimatePresence>
  )
}

const BURST_BITS = [
  { dx: '-22px', dy: '-20px', className: 'bg-ld-lemon' },
  { dx: '20px', dy: '-24px', className: 'bg-ld-pink' },
  { dx: '26px', dy: '4px', className: 'bg-ld-sky' },
  { dx: '14px', dy: '22px', className: 'bg-ld-mint' },
  { dx: '-16px', dy: '22px', className: 'bg-ld-lilac' },
  { dx: '-28px', dy: '2px', className: 'bg-ld-lemon' },
] as const

export function SparkBurst({
  active,
  className,
}: {
  active: boolean
  className?: string
}) {
  if (!active) return null
  return (
    <span
      aria-hidden="true"
      className={cn('pointer-events-none absolute inset-0 z-20', className)}
    >
      {BURST_BITS.map((bit, index) => (
        <span
          key={index}
          className={cn('ld-spark absolute top-1/2 left-1/2 size-2 rounded-sm', bit.className)}
          style={
            {
              '--ld-dx': bit.dx,
              '--ld-dy': bit.dy,
              animationDelay: `${index * 18}ms`,
            } as CSSProperties
          }
        />
      ))}
    </span>
  )
}
