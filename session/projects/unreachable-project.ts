import type { ProjectRecord } from '../../storage'
import type { SessionPorts } from '../ports'

/**
 * Whether the record names a workspace project whose storage did not answer: the workspace may miss
 * projects, and it does not hold this one or cannot tell. Never rejects.
 */
export async function isUnreachable(ports: SessionPorts, record: ProjectRecord): Promise<boolean> {
  if (!ports.workspace.mayMissProjects || record.location.kind !== 'workspace') {
    return false
  }
  return ports.workspace.holdsProject(record.id).then(
    (held) => !held,
    () => true,
  )
}
