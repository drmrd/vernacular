import { useRef } from 'react'
import { LENGTH_TOLERANCE_MM, translatePoint, type Command, type Point } from '../../core'
import { useEditorSession } from '../../bridge'
import type { ElementHandle } from '../elements/element-handles'
import { useToolFeedback } from '../tools/tool-feedback-context'
import {
  ownsNewestStep,
  sendMove,
  startMove,
  type HandleMove,
  type HandleTarget,
} from './handle-move'

/** The parameters of a command to the length tolerance, as text that can be compared. */
function parametersOf(command: Command | undefined): string | undefined {
  return JSON.stringify(command?.params, (_key, value: unknown) =>
    typeof value === 'number' ? Math.round(value / LENGTH_TOLERANCE_MM) : value,
  )
}

/** Whether the step changes the element. A step along an edge does not move the handle of that edge. */
function changesElement({ editing, gesture }: HandleMove, from: Point, to: Point): boolean {
  const [before, after] = [from, to].map((point) => editing.moveHandle(gesture, point))
  return parametersOf(before) !== parametersOf(after)
}

/**
 * Moves a handle of the element by one key press and says the size the element then has, also when
 * the press changed nothing. The presses of a key held down are one run, which is one undo step.
 */
export function useHandleKeys(
  target: HandleTarget,
): (handle: ElementHandle, step: Point, held: boolean) => void {
  const session = useEditorSession()
  const { show } = useToolFeedback()
  const runRef = useRef<HandleMove | null>(null)

  return (handle, step, held) => {
    const last = runRef.current
    const goesOn = held && last?.gesture.handleId === handle.id && ownsNewestStep(session, last)
    const run = goesOn ? last : startMove(session, target, handle)
    runRef.current = run
    const point = translatePoint(handle.point, step)
    if (changesElement(run, handle.point, point)) sendMove(session, run, point)
    const size = target.editing.sizeSentence?.(session.getProject(), target.ref)
    if (size !== undefined) show({ announcement: size, transient: true })
  }
}
