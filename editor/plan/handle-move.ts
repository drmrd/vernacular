import {
  distance,
  LENGTH_TOLERANCE_MM,
  type ElementRef,
  type Point,
  type ProjectCommand,
  type SceneGraph,
} from '../../core'
import type { EditorSession } from '../../bridge'
import type { ElementHandle, ElementHandles, HandleGesture } from '../elements/element-handles'
import { createDragTransaction } from './drag-transaction'

/** An element and its handles. */
export interface HandleTarget {
  readonly ref: ElementRef
  readonly editing: ElementHandles
  readonly handles: readonly ElementHandle[]
}

/** One move of a handle, by a drag or by a run of key presses, which is one undo step. */
export interface HandleMove {
  readonly editing: ElementHandles
  readonly gesture: HandleGesture
  /** Where the move last asked the handle to be; the handle's own point at first. */
  handlePoint: Point
  /** The scene graph as the move last left it. Absent when its last step left no undo step. */
  graphAfterMove?: SceneGraph | undefined
  /** The parameters of the command that the element as it stands answers to. Absent until needed. */
  shownParameters?: string | undefined
  /** Why the rules refused the last point the move asked for. Absent when they allowed it. */
  refusal?: string | undefined
}

/** The start of a move of the handle, from the project as it is now. */
export function startMove(
  session: EditorSession,
  { editing, ref }: HandleTarget,
  handle: ElementHandle,
): HandleMove {
  // A command replaces the top-level slices it changes, so a shallow copy is a snapshot.
  const project = { ...session.getProject() }
  return {
    editing,
    gesture: { project, ref, handleId: handle.id },
    handlePoint: handle.point,
  }
}

/** Whether the newest undo step is the one this move made. */
export function ownsNewestStep(session: EditorSession, move: HandleMove): boolean {
  return move.graphAfterMove === session.getSceneGraph()
}

/** The parameters of a command to the length tolerance, as text that can be compared. */
export function parametersOf(command: ProjectCommand | undefined): string | undefined {
  return JSON.stringify(command?.params, (_key, value: unknown) =>
    typeof value === 'number' ? Math.round(value / LENGTH_TOLERANCE_MM) : value,
  )
}

/**
 * Records the whole move so far as its one undo step. The session cannot reopen a step it has
 * committed, so the move takes back its own newest step and records the move again as a drag
 * transaction of one command, until the session can join the steps of a run itself. When the
 * project refuses the command, the move puts back the step it took back, so a refused step leaves
 * the element where the move had taken it and the move still owns its undo step. A move that comes
 * back to where it began changes nothing, so it leaves no undo step and owns none. The step it
 * took back stays on the redo stack until the next edit.
 */
function sendStep(session: EditorSession, move: HandleMove, command: ProjectCommand): void {
  const undid = ownsNewestStep(session, move)
  if (undid) session.undo()
  const transaction = createDragTransaction(session, command.description)
  const refused = transaction.update([command]).status === 'rejected'
  const applied = transaction.commit().status === 'applied'
  const putBack = refused && undid
  if (putBack) session.redo()
  move.graphAfterMove = applied || putBack ? session.getSceneGraph() : undefined
}

/**
 * The command that puts the handle at the point, or undefined when the rules refuse the point. The
 * move keeps the sentence of a refusal for the caller to show.
 */
export function commandTo(move: HandleMove, point: Point): ProjectCommand | undefined {
  move.handlePoint = point
  const command = move.editing.moveHandle(move.gesture, point)
  move.refusal = command ? undefined : move.editing.refusalSentence?.(move.gesture, point)
  return command
}

/**
 * Sends the command that puts the handle at the point, if the point is new, the rules allow it, and
 * it changes the element. A step along an edge does not move the handle of that edge.
 */
export function sendMove(session: EditorSession, move: HandleMove, point: Point): void {
  // Saves building a command for a step that cannot change the element; the parameters would be equal.
  if (distance(point, move.handlePoint) <= LENGTH_TOLERANCE_MM) return
  move.shownParameters ??= parametersOf(move.editing.moveHandle(move.gesture, move.handlePoint))
  const command = commandTo(move, point)
  if (command === undefined) return
  const parameters = parametersOf(command)
  if (parameters === move.shownParameters) return
  move.shownParameters = parameters
  sendStep(session, move, command)
}
