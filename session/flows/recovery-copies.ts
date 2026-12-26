import type { Project } from '../../core'
import type { ChosenRecoveryCopy, PackSupplies, RecoveryCopy } from '../../storage'
import type { DocumentHandle, ReadFailed } from '../handle/handle-types'
import { storageUnavailable } from '../handle/thrown-failures'
import type { SessionPorts } from '../ports'
import { locate } from './locate-store'
import { assetsOfFolder, openAsNewProject, type NewProjectResult } from './new-project-copy'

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
    if (!(await located.store.holdsProject(id))) {
      return { ok: false, failure: { kind: 'not-found' } }
    }
    return { ok: true, copies: await located.store.recoveryCopies(id) }
  } catch (error) {
    return storageUnavailable(error)
  }
}

const RECOVERY_COPY_SUFFIX = ' (recovery copy)'

/** The name of a project opened from a recovery copy: "<name> (recovery copy)". */
export function recoveryCopyName(name: string): string {
  return `${name}${RECOVERY_COPY_SUFFIX}`
}

/** The copy of a stored project to open, and where an installed pack supplies assets from. */
export interface RecoveryCopyRequest {
  readonly id: string
  readonly copy: ChosenRecoveryCopy
  readonly packSupplies?: PackSupplies
}

/** Why a chosen copy did not open: its bytes are not the ones that were listed, or they do not open. */
export type RecoveryCopyRefusal = { readonly kind: 'copy-changed' }

/** The new project now open, or why the current project stays open. */
export type RecoveryCopyAsNewResult =
  | NewProjectResult
  | { readonly ok: false; readonly failure: RecoveryCopyRefusal }

function namedAsRecoveryCopy(project: Project): Project {
  return { ...project, meta: { ...project.meta, name: recoveryCopyName(project.meta.name) } }
}

/**
 * Opens a listed copy of a stored project as a new workspace project, named as a recovery copy.
 * The copy is read before the switch, so a copy that cannot be read closes nothing. No file of the
 * failed project changes, not even a backup for a copy that migrates. Never rejects.
 */
export async function openRecoveryCopyAsNew(
  ports: SessionPorts,
  current: DocumentHandle | undefined,
  request: RecoveryCopyRequest,
): Promise<RecoveryCopyAsNewResult> {
  try {
    const located = await locate(ports, request.id)
    if (!located.ok) {
      return located
    }
    const read = await located.store.readRecoveryCopy(request.id, request.copy)
    if (!read.ok) {
      return { ok: false, failure: { kind: 'copy-changed' } }
    }
    return await openAsNewProject(ports, current, {
      project: namedAsRecoveryCopy(read.project),
      floorIdsReplaced: read.floorIdsReplaced,
      packSupplies: request.packSupplies,
      supplied: (needed) => assetsOfFolder(ports, request.id, needed),
    })
  } catch (error) {
    return storageUnavailable(error)
  }
}
