// Lightweight Mera Stash preview inside the homepage dashboard demo so the
// sidebar's Stash entry is a real, themed view rather than a dead button.
import { FileTextIcon, FolderIcon } from 'lucide-react'
import { copy } from '@/copy'

export function DashboardStash({ onOpenChat }: { onOpenChat: () => void }) {
  const s = copy.landing.dashboard.stash
  return (
    <div
      data-slot="landing-demo-stash"
      className="min-h-0 flex-1 overflow-y-auto bg-background px-3 py-4 sm:px-6 sm:py-5 [scrollbar-width:thin]"
    >
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-4">
        <div className="min-w-0">
          <p className="font-hand text-[11px] font-bold tracking-wide text-muted-foreground uppercase">
            {copy.nav.library}
          </p>
          <h3 className="mt-1 font-display text-xl leading-tight text-foreground sm:text-2xl">
            {s.title}
          </h3>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {s.description}
          </p>
        </div>

        <div className="rounded-xl border-2 border-foreground/80 bg-paper p-3.5 text-foreground shadow-ink sm:p-4">
          <div className="grid min-w-0 gap-2 sm:grid-cols-3">
            {s.folders.map((folder) => (
              <div
                key={folder.name}
                data-slot="demo-stash-folder"
                className="flex min-w-0 items-center gap-2.5 rounded-xl border border-border bg-card/70 p-2.5"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                  <FolderIcon aria-hidden="true" className="size-4" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{folder.name}</span>
                  <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground">
                    {folder.meta}
                  </span>
                </span>
              </div>
            ))}
          </div>

          <div className="mt-3 flex min-w-0 flex-col gap-2">
            {s.files.map((file, index) => (
              <div
                key={file.name}
                data-slot="demo-stash-file"
                className="flex min-w-0 flex-wrap items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2"
              >
                <FileTextIcon aria-hidden="true" className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-mono text-xs font-semibold text-foreground">
                    {file.name}
                  </span>
                  <span className="mt-0.5 block truncate font-hand text-[11px] text-muted-foreground">
                    {file.meta}
                  </span>
                </span>
                <span className="rounded-full border border-border bg-hl-3/70 px-2 py-0.5 font-hand text-[10px] font-bold text-hl-ink">
                  {file.state}
                </span>
                {index === 0 ? (
                  <button
                    type="button"
                    data-slot="demo-stash-open-chat"
                    onClick={onOpenChat}
                    className="inline-flex min-h-9 shrink-0 items-center rounded-full border-2 border-foreground/80 bg-hl-1 px-3 font-hand text-[11px] font-bold text-hl-ink shadow-ink transition-[transform,box-shadow] duration-150 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none motion-reduce:transition-none"
                  >
                    {s.openChat}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>

        <p className="rounded-xl border border-dashed border-border bg-card/50 px-3 py-2 font-hand text-xs leading-relaxed font-bold text-muted-foreground">
          {s.note}
        </p>
      </div>
    </div>
  )
}
