import { hasSwitchedToMemory } from '../../storage'
import type { SessionPorts } from '../ports'
import { isUnreachable } from '../projects/unreachable-project'
import type { OpenFailed, OpenRequest, ReadFailed } from './handle-types'
import { storageUnavailable, UNREACHABLE_PROJECT } from './thrown-failures'

/**
 * The failure to report for an open or a read that failed. A project that was not found while the
 * workspace may miss projects, and that has a record, is in a storage that did not answer. The same
 * holds without a record when the index fell back to memory, which has lost the records. Never
 * rejects.
 */
export async function reportedFailure<Failed extends OpenFailed>(
  ports: SessionPorts,
  request: OpenRequest,
  failed: Failed,
): Promise<Failed | ReadFailed> {
  const mayBeMissed = request.location.kind === 'workspace' && ports.workspace.mayMissProjects
  if (failed.failure.kind !== 'not-found' || !mayBeMissed) {
    return failed
  }
  try {
    const record = await ports.index.get(request.id)
    const unreachable =
      record === undefined ? hasSwitchedToMemory(ports.index) : await isUnreachable(ports, record)
    return unreachable ? storageUnavailable(UNREACHABLE_PROJECT) : failed
  } catch (error) {
    return storageUnavailable(error)
  }
}
