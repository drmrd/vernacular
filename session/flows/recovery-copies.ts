import type { RecoveryCopy } from '../../storage'
import type { ReadFailed } from '../handle/handle-types'
import { storageUnavailable } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { locate } from './locate-store'

/** The copies that Vernacular keeps of a project, newest first, or why they cannot be listed. */
export type RecoveryCopiesResult =
  | { readonly ok: true; readonly copies: readonly RecoveryCopy[] }
  | ReadFailed

/**
 * Lists the backups and recovery copies kept for a stored project, from the folder that its record
 * names and from the workspace otherwise. Gives `not-found` when its store has no plan file
 * for the id. Writes nothing. The promise never rejects.
 */
export async function listRecoveryCopies(
  ports: SessionPorts,
  id: string,
): Promise<RecoveryCopiesResult> {
  try {
    const located = await locate(ports, id)
    if (!located.ok) {
      return located
    }
    const projects = await located.store.list()
    if (!projects.some((project) => project.id === id)) {
      return { ok: false, failure: { kind: 'not-found' } }
    }
    return { ok: true, copies: await located.store.recoveryCopies(id) }
  } catch (error) {
    return storageUnavailable(error)
  }
}
