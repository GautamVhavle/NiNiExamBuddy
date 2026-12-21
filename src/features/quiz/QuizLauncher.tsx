// src/features/quiz/QuizLauncher.tsx, lazy boundary for the quiz feature.
// Chat/header/Library/Progress only ship a lightweight trigger; the launcher,
// sheet, question card, report card and quiz state machine load on first open.
import { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { ComponentType, Ref } from 'react'
import { ClipboardPenLineIcon } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { copy } from '@/copy'
import type { QuizLauncherHandle, QuizLauncherProps } from './QuizLauncherImpl'

export type {
  QuizCompletedEvent,
  QuizLauncherHandle,
  QuizLauncherProps,
} from './QuizLauncherImpl'

type QuizLauncherImplComponent = ComponentType<QuizLauncherProps>

let implPromise: Promise<typeof import('./QuizLauncherImpl')> | null = null

function loadImpl(): Promise<typeof import('./QuizLauncherImpl')> {
  implPromise ??= import('./QuizLauncherImpl')
  return implPromise
}

export function QuizLauncher(props: QuizLauncherProps) {
  const { ref, showTrigger = true, className } = props
  const [Impl, setImpl] = useState<QuizLauncherImplComponent | null>(null)
  const [pendingOpen, setPendingOpen] = useState(false)
  const innerRef = useRef<QuizLauncherHandle>(null)

  const load = useCallback(() => {
    loadImpl()
      .then((module) => setImpl(() => module.QuizLauncher))
      .catch(() => {})
  }, [])

  const openConfig = useCallback(() => {
    if (innerRef.current) {
      innerRef.current.openConfig()
      return
    }
    setPendingOpen(true)
    load()
  }, [load])

  const close = useCallback(() => {
    setPendingOpen(false)
    innerRef.current?.close()
  }, [])

  useImperativeHandle(ref as Ref<QuizLauncherHandle>, () => ({ openConfig, close }), [
    close,
    openConfig,
  ])

  useEffect(() => {
    if (!Impl || !pendingOpen) return
    innerRef.current?.openConfig()
    setPendingOpen(false)
  }, [Impl, pendingOpen])

  if (Impl) {
    return <Impl {...props} ref={innerRef} />
  }

  if (!showTrigger) return null

  return (
    <div
      data-slot="quiz-launcher"
      className={cn('inline-flex min-w-0 shrink-0 items-center', className)}
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11 min-w-11 shrink-0 gap-1.5 border-2 border-foreground/80 bg-paper px-2.5 text-foreground shadow-ink pointer-fine:min-h-8 pointer-fine:hover:translate-x-[2px] pointer-fine:hover:translate-y-[2px] pointer-fine:hover:shadow-none active:translate-x-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transform-none motion-reduce:transition-none"
        data-motion-still="true"
        aria-label={copy.quiz.launcherTitle}
        onClick={openConfig}
      >
        <ClipboardPenLineIcon aria-hidden="true" />
        <span className="hidden sm:inline">{copy.quiz.launcherTitle}</span>
        <span className="sm:hidden">{copy.quiz.headerCta}</span>
      </Button>
    </div>
  )
}

export default QuizLauncher
