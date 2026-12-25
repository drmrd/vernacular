import type { Project } from '../../core'
import { newProjectId } from '../../storage'
import type { ProjectRecord, RecoverableProject } from '../../storage'
import type { OpenRequest } from '../handle/handle-types'
import type { SessionPorts } from '../ports'
import { reconcileIndex } from '../projects/reconcile-index'
import { isUnreachable } from '../projects/unreachable-project'
import { recentRecords } from '../projects/recent-records'

const WORKSPACE: OpenRequest['location'] = { kind: 'workspace' }

/** The request of a new project under a new id, kept in the workspace. */
export function newProjectRequest(create: () => Project): OpenRequest {
  return { id: newProjectId([]), location: WORKSPACE, create }
}

const RECOVERY_LOOKUP_WARNING =
  'The projects holding only a recovery snapshot could not be listed; the start goes on without them.'

/** Whether the latest record was used after the never-saved project's newest snapshot. */
function usedAfterNewestSnapshot(record: ProjectRecord, neverSaved: RecoverableProject): boolean {
  return (
    record.lastUsedAt !== undefined && Date.parse(record.lastUsedAt) > neverSaved.newestSnapshotAt
  )
}

/** Whether the start opens the never-saved project: no record exists, or none was used since. */
function opensNeverSaved(
  latest: ProjectRecord | undefined,
  neverSaved: RecoverableProject | undefined,
): neverSaved is RecoverableProject {
  return (
    neverSaved !== undefined &&
    (latest === undefined || !usedAfterNewestSnapshot(latest, neverSaved))
  )
}

/** The newest project that holds only a recovery snapshot; none when the lookup fails. */
async function newestNeverSavedProject(
  ports: SessionPorts,
): Promise<RecoverableProject | undefined> {
  try {
    return (await ports.workspace.recoverableProjects()).at(-1)
  } catch (error) {
    try {
      console.warn(RECOVERY_LOOKUP_WARNING, error)
    } catch {
      // The warning only reports; a console that cannot take it must not change the result.
    }
    return undefined
  }
}

/**
 * The request of the start. The never-saved project is the newest project that holds only a
 * recovery snapshot. It opens, with its recovery offered, when no record exists or when the
 * latest record was not used after the project's newest snapshot; a tie, an absent
 * `lastUsedAt`, and an unparsable one all go to the never-saved project. Otherwise the latest
 * record opens, and with neither a record nor a never-saved project a new project under a new
 * id opens. A latest project whose storage did not answer is asked for without `create`, so no
 * empty project takes its place. The promise never rejects.
 */
export async function startProject(
  ports: SessionPorts,
  create: () => Project,
): Promise<OpenRequest> {
  const latest = recentRecords(await reconcileIndex(ports))[0]
  const neverSaved = await newestNeverSavedProject(ports)
  if (opensNeverSaved(latest, neverSaved)) {
    return { id: neverSaved.id, location: WORKSPACE, create }
  }
  if (latest === undefined) {
    return newProjectRequest(create)
  }
  if (latest.location.kind === 'folder') {
    return { id: latest.id, location: latest.location }
  }
  if (await isUnreachable(ports, latest)) {
    return { id: latest.id, location: WORKSPACE }
  }
  return { id: latest.id, location: WORKSPACE, create }
}
