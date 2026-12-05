import type { RecoveryCopy } from '../../storage'
import { findDocumentStore } from '../handle/find-document-store'
import type { ReadFailed } from '../handle/handle-types'
import { storageUnavailable } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { recentTarget } from './open-recent'

/** The copies that Vernacular keeps of a project, newest first, or why they cannot be listed. */
export type RecoveryCopiesResult =
  | { readonly ok: true; readonly copies: readonly RecoveryCopy[] }
  | ReadFailed

/**
 * Lists the backups and recovery copies kept for a stored project, from the folder that its record
 * names and from the workspace otherwise. Gives `not-found` for an id that its store does not
 * hold. Writes nothing. The promise never rejects.
 */
export async function listRecoveryCopies(
  ports: SessionPorts,
  id: string,
): Promise<RecoveryCopiesResult> {
  try {
    const target = await recentTarget(ports, id)
    if (!target.ok) {
      return target
    }
    const found = await findDocumentStore(ports, target.request)
    if (!found.ok) {
      return found
    }
    const projects = await found.store.list()
    if (!projects.some((project) => project.id === id)) {
      return { ok: false, failure: { kind: 'not-found' } }
    }
    return { ok: true, copies: await found.store.recoveryCopies(id) }
  } catch (error) {
    return storageUnavailable(error)
  }
}
