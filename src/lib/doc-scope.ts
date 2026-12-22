// src/lib/doc-scope.ts, which study docs are shared with the chats of a folder.
// Retrieval scope rules live in features/study/search.ts; this helper keeps the
// folder-shared test in one place for search, linking and thread purge.
import type { StudyDoc } from '@/lib/db'

/**
 * True when a doc is shared folder material for its `notebookId`:
 * - uploaded to a folder/Stash (`origin: 'folder'`) → shared with every chat in
 *   that folder, even when it is also linked to a home chat;
 * - legacy rows without `origin` → shared only while no chat owns it
 *   (`threadId === null`);
 * - chat uploads (`origin: 'chat'`) or legacy docs linked to a chat are never
 *   shared with other chats.
 */
export function isFolderSharedDoc(
  doc: Pick<StudyDoc, 'notebookId' | 'threadId' | 'origin'>,
): boolean {
  if (doc.notebookId === null) return false
  if (doc.origin === 'folder') return true
  if (doc.origin === 'chat') return false
  return doc.threadId === null
}
