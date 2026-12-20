import {
  distance,
  LENGTH_TOLERANCE_MM,
  type Command,
  type Point,
  type SceneGraph,
} from '../../core'
import type { EditorSession } from '../../bridge'
import type { ElementHandles, HandleGesture } from '../elements/element-handles'

/** One move of a handle, by a drag or by a run of key presses, which is one undo step. */
export interface HandleMove {
  readonly editing: ElementHandles
  readonly gesture: HandleGesture
  /** Where the move last asked the handle to be; the handle's own point at first. */
  handlePoint: Point
  /** The scene graph as the move last left it. Absent until the move changes the project. */
  leftGraph?: SceneGraph
}

/** Whether the newest undo step is the one this move made. */
export function ownsNewestStep(session: EditorSession, move: HandleMove): boolean {
  return move.leftGraph === session.getSceneGraph()
}

/** The command as a new undo step, whatever came before it. */
function asNewStep({ type, params, description }: Command): Command {
  return { type, params, description }
}

export function sendMove(session: EditorSession, move: HandleMove, point: Point): void {
  if (distance(point, move.handlePoint) <= LENGTH_TOLERANCE_MM) return
  move.handlePoint = point
  const command = move.editing.moveHandle(move.gesture, point)
  if (command === undefined) return
  session.dispatch(ownsNewestStep(session, move) ? command : asNewStep(command))
  move.leftGraph = session.getSceneGraph()
}
