import { useParams } from 'react-router'
import { EmptyState } from '@/components/layout/EmptyState'
import { AppHeader } from '@/features/shell/AppHeader'
import { copy } from '@/copy'

/** Placeholder chat route — real chat wiring lands in Task 5.1. */
export default function ChatRoute() {
  const { threadId } = useParams()

  return (
    <>
      <AppHeader title={threadId ? copy.nav.chat : copy.sidebar.newChat} />
      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-y-auto p-4 sm:p-6">
        <EmptyState
          className="flex-1"
          mood="default"
          title={threadId ? copy.placeholders.threadTitle : copy.placeholders.chatTitle}
          description={threadId ? copy.placeholders.thread : copy.placeholders.chat}
        />
      </div>
    </>
  )
}
