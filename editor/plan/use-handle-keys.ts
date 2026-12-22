import { useRef } from 'react'
import { translatePoint, type Point } from '../../core'
import { useEditorSession } from '../../bridge'
import type { ElementHandle } from '../elements/element-handles'
import { useToolFeedback } from '../tools/tool-feedback-context'
import { sendMove, startMove, type HandleMove, type HandleTarget } from './handle-move'
import { ownsNewestStep } from './key-run'

/**
 * Moves a handle of the element by one key press and says the size the element then has, also when
 * the press changed nothing. A refusal is shown and said in place of the size. The presses of a key
 * held down are one run, which is one undo step.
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
    sendMove(session, run, point)
    if (run.refusal !== undefined) return show({ notice: run.refusal })
    const size = target.editing.sizeSentence?.(session.getProject(), target.ref)
    if (size !== undefined) show({ announcement: size, transient: true })
  }
}
