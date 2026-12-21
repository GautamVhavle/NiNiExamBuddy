import { useId } from 'react'
import type { ComponentProps, ReactNode } from 'react'
import { cn } from 'cn'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRightIcon } from 'lucide-react'
import { copy } from '@/copy'
import { duration, ease, spring, useMotionPrefs } from '@/lib/motion'
import { isSectionCollapsed, useSidebarPrefs } from '@/stores/sidebar-prefs'
import type { SidebarSectionId } from '@/stores/sidebar-prefs'
import { SidebarDropCue } from './SidebarDropCue'

export type SidebarSectionProps = {
  id: SidebarSectionId
  label: string
  /** Optional trailing control on the header row (e.g. the "+" new folder button). */
  action?: ReactNode
  children: ReactNode
  className?: string
  /** Extra props for the header row (e.g. drag-and-drop handlers). */
  headerProps?: Omit<ComponentProps<'div'>, 'children' | 'className'>
  /** Highlights the header row while a dragged chat hovers over it. */
  dropActive?: boolean
}

/**
 * One collapsible sidebar section (Pinned · Folders · Recent): quiet Kalam
 * header with `aria-expanded`, remembered open state and a fast height collapse
 * (opacity only under reduced motion).
 */
export function SidebarSection({
  id,
  label,
  action,
  children,
  className,
  headerProps,
  dropActive = false,
}: SidebarSectionProps) {
  const collapsed = useSidebarPrefs((state) => isSectionCollapsed(state.collapsedSections, id))
  const toggleSection = useSidebarPrefs((state) => state.toggleSection)
  const { reduced } = useMotionPrefs()
  const bodyId = useId()

  return (
    <section
      data-slot="sidebar-section"
      data-section={id}
      data-collapsed={collapsed ? 'true' : undefined}
      className={cn('flex min-w-0 flex-col', className)}
    >
      <div
        {...headerProps}
        data-drop-active={dropActive ? 'true' : undefined}
        className={cn(
          'relative flex min-w-0 items-center gap-1 px-2 pt-0.5 md:pointer-fine:pt-0',
          dropActive && 'sidebar-drop-target rounded-lg',
        )}
      >
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-controls={bodyId}
          aria-label={copy.sidebar.sectionToggle.replace('{label}', label)}
          onClick={() => toggleSection(id)}
          className="group/section-header flex min-h-11 min-w-0 flex-1 items-center gap-1 rounded-lg px-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring md:pointer-fine:min-h-6"
        >
          <span className="min-w-0 truncate font-hand text-xs font-bold tracking-wide text-sidebar-foreground/70 group-hover/section-header:text-sidebar-foreground">
            {label}
          </span>
          <motion.span
            aria-hidden="true"
            initial={false}
            animate={{ rotate: collapsed ? 0 : 90 }}
            transition={reduced ? { duration: 0 } : spring.snappy}
            className="inline-flex shrink-0 text-sidebar-foreground/60 transition-opacity duration-150 group-hover/section-header:opacity-100 group-focus-visible/section-header:opacity-100 motion-reduce:transition-none md:pointer-fine:opacity-0"
          >
            <ChevronRightIcon className="size-3.5" />
          </motion.span>
        </button>
        {action ? <div className="flex shrink-0 items-center">{action}</div> : null}
        {dropActive ? <SidebarDropCue /> : null}
      </div>
      <AnimatePresence initial={false}>
        {collapsed ? null : (
          <motion.div
            id={bodyId}
            key="sidebar-section-body"
            initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            animate={reduced ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
            exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
            transition={{ duration: duration.fast, ease: ease.out }}
            className="min-w-0 overflow-hidden"
          >
            {children}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
