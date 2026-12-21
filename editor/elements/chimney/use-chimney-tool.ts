import { useRef, type PointerEvent } from 'react'
import { addChimney, chimneyPlacement, CHIMNEY_KIND_ID, type Point } from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { snapBypassed } from './chimney-snap-bypass'
import { CHIMNEY_PLACED_SENTENCE, OCCUPIED_SENTENCE } from './chimney-tool-messages'
import { useChimneyGhost, type ChimneyGhost } from './use-chimney-ghost'
import { useChimneyPose } from './use-chimney-pose'
import { useChimneyToolKeys } from './use-chimney-tool-keys'
import { useChimneyTurn } from './use-chimney-turn'

/** Whether the events come from a mouse, as one with no reported type is taken to. */
function isMouse(pointerType: string | null): boolean {
  return !pointerType || pointerType === 'mouse'
}

/** A press places at the point, and the ghost follows the pointer. */
function useChimneyPointer(
  ghost: ChimneyGhost,
  placeAt: (point: Point, bypassed: boolean) => void,
): ToolPointerHandlers {
  const { viewport } = useViewport()
  const lastPointerType = useRef<string | null>(null)

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    lastPointerType.current = event.pointerType
    if (event.button !== PRIMARY_BUTTON) return
    ghost.followPointer(eventToWorld(event, viewport))
    placeAt(ghost.followedPoint(), snapBypassed(event))
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): void {
    lastPointerType.current = event.pointerType
    ghost.followPointer(eventToWorld(event, viewport))
  }

  // A lifted finger or pen leaves the plan too, but the user still looks at the place of the tap.
  function onPointerLeave(): void {
    if (isMouse(lastPointerType.current)) ghost.leavePlan()
  }

  return { onPointerDown, onPointerMove, onPointerLeave }
}

/**
 * One primary press places a default stack at the pointer on the active floor and selects it. The
 * arrow keys move the candidate, Enter places at it, and R turns the rotation the tool holds. The
 * ghost follows whichever of the pointer and the candidate's keys acted last.
 */
export function useChimneyTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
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
    const outcome = session.dispatch(addChimney(placement.chimney))
    if (outcome.status === 'rejected') {
      ghost.showAt(pose, { notice: outcome.rejection.message })
      return
    }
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

  return useChimneyPointer(ghost, placeAt)
}
