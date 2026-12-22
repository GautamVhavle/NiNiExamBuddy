// src/features/learnings/scope.ts, shared labels for self-learning note scopes.
import { copy } from '@/copy'
import type { LearnScope } from '@shared/types'

/** Short scope phrase: "har jagah" / "Physics folder mein" / "sirf is chat mein". */
export function learnScopeLabel(scope: LearnScope, folderName?: string | null): string {
  if (scope === 'global') return copy.learn.scopeGlobal
  if (scope === 'folder') {
    const name = folderName?.trim()
    return name
      ? copy.learn.scopeFolder.replace('{folder}', name)
      : copy.learn.scopeFolderPlain
  }
  return copy.learn.scopeThread
}

/** Sentence shown before answering: "Ye baat {scope} yaad rahegi". */
export function learnScopeNote(scope: LearnScope, folderName?: string | null): string {
  return copy.learn.scopeNote.replace('{scope}', learnScopeLabel(scope, folderName))
}

/** The concrete `scopeId` a note saved with `scope` should carry. */
export function learnScopeIdFor(
  scope: LearnScope,
  threadId: string,
  notebookId: string | null,
): string | undefined {
  if (scope === 'folder') return notebookId ?? undefined
  if (scope === 'thread') return threadId
  return undefined
}
