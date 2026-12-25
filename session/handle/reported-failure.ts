import type { SessionPorts } from '../ports'
import { isUnreachable } from '../projects/unreachable-project'
import type { OpenFailed, OpenRequest } from './handle-types'
import { storageUnavailable, UNREACHABLE_PROJECT } from './thrown-failures'

/**
 * The failure to report for an open that failed. A project that was not found while the workspace
 * may miss projects, and that has a record, is in a storage that did not answer. Never rejects.
 */
export async function reportedFailure(
  ports: SessionPorts,
  request: OpenRequest,
  failed: OpenFailed,
): Promise<OpenFailed> {
  const mayBeMissed = request.location.kind === 'workspace' && ports.workspace.mayMissProjects
  if (failed.failure.kind !== 'not-found' || !mayBeMissed) {
    return failed
  }
  try {
    const record = await ports.index.get(request.id)
    const unreachable = record !== undefined && (await isUnreachable(ports, record))
    return unreachable ? storageUnavailable(UNREACHABLE_PROJECT) : failed
  } catch (error) {
    return storageUnavailable(error)
  }
}
