import type { DispatchOutcome, ProjectCommand, SceneGraph } from '../../core'
import type { EditorSession } from '../../bridge'
import { createDragTransaction } from './drag-transaction'

/** A run of key presses that is one undo step, such as a handle moved by keys or a run of turns. */
export interface KeyRun {
  /** The scene graph as the run last left it. Absent when its last step left no undo step. */
  graphAfterRun?: SceneGraph | undefined
}

/** Whether the newest undo step is the one this run made. */
export function ownsNewestStep(session: EditorSession, run: KeyRun): boolean {
  return run.graphAfterRun === session.getSceneGraph()
}

/**
 * Records the whole run so far as its one undo step. The command states the whole run from its
 * start, not the difference that its last press made. The session cannot reopen a step it has
 * committed, so the run takes back its own newest step and records the run again as a drag
 * transaction of one command, until the session can join the steps of a run itself. When the
 * project refuses the command, the run puts back the step it took back, so a refused step leaves
 * the element where the run had taken it and the run still owns its undo step. A run that comes
 * back to where it began changes nothing, so it leaves no step to undo or to redo and owns none.
 * Returns what the project did with the command.
 */
export function recordRunStep(
  session: EditorSession,
  run: KeyRun,
  command: ProjectCommand,
): DispatchOutcome {
  const undid = ownsNewestStep(session, run)
  if (undid) session.undo()
  const transaction = createDragTransaction(session, command.description)
  const outcome = transaction.update([command])
  const refused = outcome.status === 'rejected'
  const applied = transaction.commit().status === 'applied'
  const putBack = refused && undid
  if (putBack) session.redo()
  const cameBack = undid && !applied && !refused
  if (cameBack) session.forgetUndone()
  run.graphAfterRun = applied || putBack ? session.getSceneGraph() : undefined
  return outcome
}
