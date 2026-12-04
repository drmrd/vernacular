import type { Project } from '../../core'
import { newProjectId } from '../../storage'
import type { OpenRequest } from '../handle/handle-types'
import type { SessionPorts } from '../ports'
import { reconcileIndex } from '../projects/reconcile-index'
import { recentRecords } from '../projects/recent-records'

const WORKSPACE: OpenRequest['location'] = { kind: 'workspace' }

/** The request of a new project under a new id, kept in the workspace. */
export function newProjectRequest(create: () => Project): OpenRequest {
  return { id: newProjectId([]), location: WORKSPACE, create }
}

const RECOVERY_LOOKUP_WARNING =
  'The projects holding only a recovery snapshot could not be listed; the start goes on without them.'

/** The ids of the projects that hold only a recovery snapshot; none when the lookup fails. */
async function recoverableIds(ports: SessionPorts): Promise<string[]> {
  try {
    return await ports.workspace.recoverableIds()
  } catch (error) {
    try {
      console.warn(RECOVERY_LOOKUP_WARNING, error)
    } catch {
      // The warning only reports; a console that cannot take it must not change the result.
    }
    return []
  }
}

/**
 * The request of the start: the project used last. When the index holds no record, the project
 * that holds only a recovery snapshot, so that a project never saved is offered its recovery; the
 * project with the newest snapshot when there are several. Otherwise a new project under a new id.
 * The promise never rejects.
 */
export async function startProject(
  ports: SessionPorts,
  create: () => Project,
): Promise<OpenRequest> {
  const latest = recentRecords(await reconcileIndex(ports))[0]
  if (latest === undefined) {
    const recoverable = (await recoverableIds(ports)).at(-1)
    return recoverable === undefined
      ? newProjectRequest(create)
      : { id: recoverable, location: WORKSPACE, create }
  }
  if (latest.location.kind === 'folder') {
    return { id: latest.id, location: latest.location }
  }
  return { id: latest.id, location: WORKSPACE, create }
}
