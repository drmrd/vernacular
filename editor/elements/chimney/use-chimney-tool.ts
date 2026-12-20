import type { PointerEvent } from 'react'
import { addChimney, chimneyPlacement, CHIMNEY_KIND_ID, type Point } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { snapBypassed } from './chimney-snap-bypass'
import { CHIMNEY_PLACED_SENTENCE, OCCUPIED_SENTENCE } from './chimney-tool-messages'
import { useChimneyGhost } from './use-chimney-ghost'
import { useChimneyPose } from './use-chimney-pose'
import { useChimneyToolKeys } from './use-chimney-tool-keys'
import { useChimneyTurn } from './use-chimney-turn'

/**
 * One primary press places a default stack at the pointer on the active floor and selects it. The
 * arrow keys move the candidate, Enter places at it, and R turns the rotation the tool holds. The
 * ghost follows whichever of the pointer and the candidate's keys acted last.
 */
export function useChimneyTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { viewport } = useViewport()
  const poseAt = useChimneyPose()
  const ghost = useChimneyGhost(poseAt)

  function placeAt(point: Point, bypassed: boolean): void {
    if (floorId === null) return
    const pose = poseAt(point, bypassed)
    const placement = chimneyPlacement(session.getProject(), floorId, pose)
    if ('refusal' in placement) {
      if (placement.refusal === 'occupied') ghost.showAt(pose, { notice: OCCUPIED_SENTENCE })
      return
    }
    session.dispatch(addChimney(placement.chimney))
    selection.setSelection([{ kind: CHIMNEY_KIND_ID, id: placement.chimney.id }])
    ghost.showAt(pose, { announcement: CHIMNEY_PLACED_SENTENCE, transient: true })
  }

  useChimneyToolKeys({
    candidateRef: ghost.candidateRef,
    moveCandidate: ghost.moveCandidate,
    placeAt: (point, bypassed) => {
      ghost.forgetPointer()
      placeAt(point, bypassed)
    },
    turn: useChimneyTurn(ghost),
    canPlace: floorId !== null,
  })

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== PRIMARY_BUTTON) return
    ghost.followPointer(eventToWorld(event, viewport))
    placeAt(ghost.followedPoint(), snapBypassed(event))
  }

  return {
    onPointerDown,
    onPointerMove: (event) => ghost.followPointer(eventToWorld(event, viewport)),
    onPointerLeave: ghost.leavePlan,
  }
}
