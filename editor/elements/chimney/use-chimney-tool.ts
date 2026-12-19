import { useCallback, useEffect, useRef, type MutableRefObject, type PointerEvent } from 'react'
import {
  addChimney,
  chimneyPlacement,
  CHIMNEY_KIND_ID,
  placedChimneyFootprint,
  type ChimneyPose,
  type Point,
} from '../../../core'
import { useActiveFloorId, useEditorSession, useSelection } from '../../../bridge'
import { candidateSentence } from '../../plan/keyboard-candidate'
import { eventToWorld, PRIMARY_BUTTON } from '../../plan/plan-pointer'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { CHIMNEY_PLACED_SENTENCE, OCCUPIED_SENTENCE } from './chimney-tool-messages'
import { useChimneyPose } from './use-chimney-pose'
import { useChimneyToolKeys } from './use-chimney-tool-keys'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

function unturnedAt(position: Point): ChimneyPose {
  return { position, rotation: 0 }
}

interface CandidateGhost {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  readonly showGhostAt: (pose: ChimneyPose, rest?: ToolFeedback) => void
  readonly moveCandidate: (point: Point) => void
}

/** The candidate point and the ghost drawn for it, shown once on arming. */
function useCandidateGhost(): CandidateGhost {
  const { show } = useToolFeedback()
  const candidateRef = useRef<Point>(PLAN_ORIGIN)

  const showGhostAt = useCallback(
    (pose: ChimneyPose, rest: ToolFeedback = {}): void => {
      show({
        candidate: candidateRef.current,
        outline: placedChimneyFootprint(pose),
        ...rest,
      })
    },
    [show],
  )

  const moveCandidate = useCallback(
    (point: Point): void => {
      candidateRef.current = point
      showGhostAt(unturnedAt(point), { announcement: candidateSentence(point) })
    },
    [showGhostAt],
  )

  useEffect(() => {
    showGhostAt(unturnedAt(candidateRef.current))
  }, [showGhostAt])

  return { candidateRef, showGhostAt, moveCandidate }
}

/**
 * One primary press places a default stack at the pointer on the active floor and selects it. The
 * ghost, the outline of the stack a press would place, follows the pointer and returns to the
 * candidate when the pointer leaves the plan. The arrow keys move the candidate and Enter places at
 * it.
 */
export function useChimneyTool(): ToolPointerHandlers {
  const session = useEditorSession()
  const selection = useSelection()
  const floorId = useActiveFloorId()
  const { feedback, moveOutline } = useToolFeedback()
  const { viewport } = useViewport()
  const poseAt = useChimneyPose()

  const { candidateRef, showGhostAt, moveCandidate } = useCandidateGhost()

  function placeAt(point: Point): void {
    if (floorId === null) return
    const pose = poseAt(point)
    const placement = chimneyPlacement(session.getProject(), floorId, pose)
    if ('refusal' in placement) {
      if (placement.refusal === 'occupied') showGhostAt(pose, { notice: OCCUPIED_SENTENCE })
      return
    }
    session.dispatch(addChimney(placement.chimney))
    selection.setSelection([{ kind: CHIMNEY_KIND_ID, id: placement.chimney.id }])
    showGhostAt(pose, { announcement: CHIMNEY_PLACED_SENTENCE, transient: true })
  }

  useChimneyToolKeys({ candidateRef, moveCandidate, placeAt, canPlace: floorId !== null })

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== PRIMARY_BUTTON) return
    placeAt(eventToWorld(event, viewport))
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): void {
    if (feedback.transient) showGhostAt(unturnedAt(candidateRef.current))
    moveOutline(placedChimneyFootprint(poseAt(eventToWorld(event, viewport))))
  }

  function onPointerLeave(): void {
    moveOutline(placedChimneyFootprint(unturnedAt(candidateRef.current)))
  }

  return { onPointerDown, onPointerMove, onPointerLeave }
}
