import { useRef } from 'react'
import type { Point } from '../../core'
import { useEditorSession, type EditorSession } from '../../bridge'
import type { ElementHandle } from '../elements/element-handles'
import { useToolFeedback } from '../tools/tool-feedback-context'
import {
  pressedPoint,
  sendMove,
  startMove,
  type HandleMove,
  type HandleTarget,
} from './handle-move'
import { ownsNewestStep } from './key-run'

/** The id of the handle of the move, or of the one in its place when the move took that away. */
function handleAfter(
  session: EditorSession,
  { editing, ref }: HandleTarget,
  { gesture, handlePoint }: HandleMove,
): string {
  const project = session.getProject()
  const isThere = editing.handlesOf(project, ref).some(({ id }) => id === gesture.handleId)
  const inItsPlace = isThere ? undefined : editing.handleAt?.(project, ref, handlePoint)
  return inItsPlace ?? gesture.handleId
}

/**
 * Moves a handle of the element by one key press and says the size the element then has, also when
 * the press changed nothing. A refusal is shown and said in place of the size. The presses of a key
 * held down are one run, which is one undo step. When the press takes the handle itself away, the
 * focus goes to the handle where it was put, and the key held down moves nothing more.
 */
export function useHandleKeys(
  target: HandleTarget,
  focusHandle: (id: string) => void,
): (handle: ElementHandle, step: Point, held: boolean) => void {
  const session = useEditorSession()
  const { show } = useToolFeedback()
  const runRef = useRef<HandleMove | null>(null)

  return (handle, step, held) => {
    const last = runRef.current
    if (held && last?.gesture.handleId !== handle.id) return
    const goesOn = held && last !== null && ownsNewestStep(session, last)
    const run = goesOn ? last : startMove(session, target, handle)
    runRef.current = run
    sendMove(session, run, pressedPoint(run, handle.point, step))
    if (run.refusal !== undefined) return show({ notice: run.refusal })
    focusHandle(handleAfter(session, target, run))
    const size = target.editing.sizeSentence?.(session.getProject(), target.ref)
    if (size !== undefined) show({ announcement: size, transient: true })
  }
}
