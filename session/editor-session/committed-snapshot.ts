import type { Project } from '../../core'
import type { EditorSession } from './editor-session'

/**
 * The project without the open transaction, as it is now. The object that the session gives is
 * live while no transaction is open, so a caller that keeps the project while it waits takes this
 * copy. A shallow copy is enough, because each command replaces whole top-level slices.
 */
export function committedSnapshot(session: EditorSession): Project {
  return { ...session.getCommittedProject() }
}
