// src/features/folders/FolderRoute.tsx, folder workspace `/f/:folderId`:
// PageShell header with folder icon, name and actions menu (edit, subfolder,
// delete), plus the tinted FolderCover strip, Chats / Files / Brief paper tabs
// and their panels. Chats lists the folder's threads with subfolder cards;
// Files is the shared FolderFiles tab; Brief saves the folder brief.
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PinIcon,
  Trash2Icon,
} from 'lucide-react'
import { toast } from 'sonner'
import { BUILT_IN_PERSONAS } from '@shared/personas'
import { stripEmDashes } from '@shared/text'
import { NotebookIcon } from '@/components/brand/NotebookIcon'
import { EmptyState } from '@/components/layout/EmptyState'
import { PageShell } from '@/components/layout/PageShell'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Item, ItemActions, ItemGroup } from '@/components/ui/item'
import { SidebarTrigger } from '@/components/ui/sidebar-core'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent } from '@/components/ui/tabs'
import { copy } from '@/copy'
import { DeleteNotebookDialog, NotebookDialog } from '@/features/shell/NotebookDialog'
import { ThreadActionsMenu } from '@/features/shell/ThreadActionsMenu'
import { FolderFiles } from '@/features/study/FolderFiles'
import { notebookAccent } from '@/lib/notebook-style'
import { notebookChildren } from '@/lib/notebook-tree'
import { useDocs } from '@/lib/repos/docs'
import { getNotebook, setNotebookBrief, useNotebooksState } from '@/lib/repos/notebooks'
import { useCustomPersonas } from '@/lib/repos/personas'
import { useThreads } from '@/lib/repos/threads'
import { formatAgo } from '@/lib/time-ago'
import {
  FolderBriefEditor,
  FolderCover,
  FolderEmptyNote,
  FolderSubfolderCard,
  FolderTabPanel,
  FolderTabsBar,
} from './FolderWorkspace'

type FolderTab = 'chats' | 'files' | 'brief'

function FolderBriefPanel({
  folderId,
  initialBrief,
}: {
  folderId: string
  initialBrief: string
}) {
  const [brief, setBrief] = useState(initialBrief)
  const [saving, setSaving] = useState(false)
  const dirty = brief.trim() !== initialBrief.trim()

  const save = async () => {
    if (saving || !dirty) return
    setSaving(true)
    try {
      const saved = await setNotebookBrief(folderId, brief.trim() || null)
      if (saved) toast(copy.folders.briefSaved)
    } finally {
      setSaving(false)
    }
  }

  return (
    <FolderBriefEditor
      value={brief}
      onChange={setBrief}
      dirty={dirty}
      saving={saving}
      onSave={() => void save()}
    />
  )
}

export default function FolderRoute() {
  const { folderId } = useParams()
  const navigate = useNavigate()
  const notebooksState = useNotebooksState()
  const loaded = notebooksState !== undefined
  const notebooks = useMemo(() => notebooksState ?? [], [notebooksState])
  const threads = useThreads()
  const customPersonas = useCustomPersonas()
  const [tab, setTab] = useState<FolderTab>('chats')
  const [editOpen, setEditOpen] = useState(false)
  const [createChildOpen, setCreateChildOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const personaNames = useMemo(() => {
    const names = new Map<string, string>()
    for (const persona of BUILT_IN_PERSONAS) names.set(persona.id, persona.name)
    for (const persona of customPersonas) names.set(persona.id, persona.name)
    return names
  }, [customPersonas])

  const folder = useMemo(
    () => (folderId ? (notebooks.find((notebook) => notebook.id === folderId) ?? null) : null),
    [notebooks, folderId],
  )
  const parent = useMemo(
    () =>
      folder?.parentId
        ? (notebooks.find((notebook) => notebook.id === folder.parentId) ?? null)
        : null,
    [notebooks, folder],
  )
  const childFolders = useMemo(
    () => (folder ? notebookChildren(notebooks, folder.id) : []),
    [notebooks, folder],
  )
  const folderThreads = useMemo(
    () => (folder ? threads.filter((thread) => thread.notebookId === folder.id) : []),
    [threads, folder],
  )
  const folderDocs = useDocs({ notebookId: folder?.id ?? '' })

  if (!loaded) {
    return (
      <PageShell
        title={<Skeleton className="h-6 w-40 rounded-md" />}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
      >
        <div className="flex min-w-0 flex-col gap-2" aria-busy="true">
          {[0, 1, 2, 3].map((row) => (
            <Skeleton key={row} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </PageShell>
    )
  }

  if (!folder) {
    return (
      <PageShell
        title={copy.sidebar.notebooks}
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
      >
        <EmptyState
          mood="sleepy"
          title={copy.folders.notFound}
          actions={
            <Link to="/chats" className={buttonVariants({ className: 'min-h-11 px-4' })}>
              {copy.chats.title}
            </Link>
          }
        />
      </PageShell>
    )
  }

  const folderColor = notebookAccent(folder.colorIndex)
  const childCount = (childId: string) =>
    threads.filter((thread) => thread.notebookId === childId).length

  return (
    <>
      <PageShell
        title={
          <span className="flex min-w-0 items-center gap-2">
            <NotebookIcon
              icon={folder.icon}
              emoji={folder.emoji}
              colorIndex={folder.colorIndex}
              size="sm"
            />
            <span className="min-w-0 truncate">{folder.name}</span>
          </span>
        }
        back={<SidebarTrigger aria-label={copy.sidebar.toggle} className="size-11 shrink-0" />}
        actions={
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-lg"
                  className="size-11 shrink-0"
                  aria-label={`${copy.notebooks.actionsLabel}: ${folder.name}`}
                />
              }
            >
              <MoreHorizontalIcon aria-hidden="true" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-52">
              <DropdownMenuItem
                className="min-h-11 gap-2 sm:min-h-9"
                onClick={() => setEditOpen(true)}
              >
                <PencilIcon aria-hidden="true" />
                {copy.notebooks.edit}
              </DropdownMenuItem>
              <DropdownMenuItem
                className="min-h-11 gap-2 sm:min-h-9"
                onClick={() => setCreateChildOpen(true)}
              >
                <FolderPlusIcon aria-hidden="true" />
                {copy.library.newSubfolder}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="min-h-11 gap-2 sm:min-h-9"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2Icon aria-hidden="true" />
                {copy.notebooks.delete}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        }
      >
        <FolderCover
          folder={folder}
          chatCount={folderThreads.length}
          parent={parent}
          newChatTo={`/chat?folder=${encodeURIComponent(folder.id)}`}
        />

        <Tabs
          value={tab}
          onValueChange={(value) => {
            if (value === 'chats' || value === 'files' || value === 'brief') setTab(value)
          }}
          className="min-w-0 gap-3"
        >
          <FolderTabsBar chatCount={folderThreads.length} fileCount={folderDocs.length} />

          <TabsContent value="chats" className="min-w-0">
            <FolderTabPanel className="flex min-w-0 flex-col gap-4">
              {childFolders.length > 0 ? (
                <section className="flex min-w-0 flex-col gap-2">
                  <h2 className="min-w-0 font-hand text-sm font-bold text-muted-foreground">
                    {copy.folders.subfolders}
                  </h2>
                  <ul className="grid min-w-0 list-none gap-2.5 p-0 sm:grid-cols-2">
                    {childFolders.map((child) => (
                      <FolderSubfolderCard
                        key={child.id}
                        folder={child}
                        chatCount={childCount(child.id)}
                      />
                    ))}
                  </ul>
                </section>
              ) : null}

              {folderThreads.length > 0 ? (
                <ItemGroup className="min-w-0 gap-1.5">
                  {folderThreads.map((thread) => {
                    const title =
                      stripEmDashes(thread.title.trim()) || copy.empty.loading.titlePending
                    const personaName = personaNames.get(thread.personaId)
                    return (
                      <Item
                        key={thread.id}
                        variant="outline"
                        size="sm"
                        className="min-h-16 min-w-0 gap-0 rounded-xl p-0 transition-colors hover:bg-sidebar-accent/45"
                      >
                        <Link
                          to={`/c/${thread.id}`}
                          className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-xl px-3 py-2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          {thread.pinned ? (
                            <PinIcon aria-hidden="true" className="size-4 shrink-0 text-margin" />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="size-2.5 shrink-0 rounded-full"
                              style={{ backgroundColor: folderColor }}
                            />
                          )}
                          <span className="flex min-w-0 flex-1 flex-col gap-1">
                            <span className="min-w-0 truncate text-sm font-medium text-foreground">
                              {title}
                            </span>
                            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                              {personaName ? (
                                <span className="min-w-0 truncate">
                                  <span className="sr-only">{copy.chats.personaLabel}: </span>
                                  {personaName}
                                </span>
                              ) : null}
                              <span className="whitespace-nowrap">
                                {formatAgo(thread.updatedAt, now)}
                              </span>
                            </span>
                          </span>
                        </Link>
                        <ItemActions className="shrink-0 pr-1">
                          <ThreadActionsMenu
                            thread={thread}
                            notebooks={notebooks}
                            displayTitle={title}
                            triggerClassName="size-11 shrink-0 rounded-xl text-muted-foreground hover:text-foreground"
                          />
                        </ItemActions>
                      </Item>
                    )
                  })}
                </ItemGroup>
              ) : childFolders.length === 0 ? (
                <FolderEmptyNote
                  folder={folder}
                  newChatTo={`/chat?folder=${encodeURIComponent(folder.id)}`}
                  onAddFiles={() => setTab('files')}
                />
              ) : (
                <p
                  data-slot="folder-no-chats"
                  className="min-w-0 rounded-xl border border-dashed border-border bg-card/50 px-3 py-3 font-hand text-sm leading-snug text-muted-foreground wrap-break-word"
                >
                  {copy.folders.noChats}
                </p>
              )}
            </FolderTabPanel>
          </TabsContent>

          <TabsContent value="files" className="min-w-0">
            <FolderTabPanel>
              <FolderFiles notebookId={folder.id} />
            </FolderTabPanel>
          </TabsContent>

          <TabsContent value="brief" className="min-w-0">
            <FolderTabPanel>
              <FolderBriefPanel
                key={`${folder.id}:${folder.brief ?? ''}`}
                folderId={folder.id}
                initialBrief={folder.brief ?? ''}
              />
            </FolderTabPanel>
          </TabsContent>
        </Tabs>
      </PageShell>

      <NotebookDialog
        open={editOpen}
        notebook={folder}
        onOpenChange={(open) => {
          if (!open) setEditOpen(false)
        }}
      />
      <NotebookDialog
        open={createChildOpen}
        notebook={null}
        parentId={folder.id}
        parentName={folder.name}
        onOpenChange={(open) => {
          if (!open) setCreateChildOpen(false)
        }}
      />
      <DeleteNotebookDialog
        open={deleteOpen}
        notebook={folder}
        onOpenChange={(open) => {
          if (open) return
          setDeleteOpen(false)
          void getNotebook(folder.id).then((row) => {
            if (!row) navigate('/chats', { replace: true })
          })
        }}
      />
    </>
  )
}
