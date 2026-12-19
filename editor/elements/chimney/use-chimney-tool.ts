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
import { useHeldAltKey } from '../../plan/use-held-alt-key'
import { useViewport } from '../../plan/viewport-context'
import type { ToolPointerHandlers } from '../../tools/tool-entry'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { snapBypassed } from './chimney-snap-bypass'
import { CHIMNEY_PLACED_SENTENCE, OCCUPIED_SENTENCE } from './chimney-tool-messages'
import { useChimneyPose } from './use-chimney-pose'
import { useChimneyToolKeys, type ChimneyKeyActions } from './use-chimney-tool-keys'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

/** The pose the ghost shows for a raw point: snapped, or raw while Alt is held. */
type GhostPose = (raw: Point) => ChimneyPose

interface CandidateGhost {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  readonly showGhostAt: (pose: ChimneyPose, rest?: ToolFeedback) => void
  readonly moveCandidate: (point: Point) => void
}

/** The candidate point and the ghost drawn for it, with the candidate marker shown once on arming. */
function useCandidateGhost(ghostPose: GhostPose): CandidateGhost {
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
      showGhostAt(ghostPose(point), { announcement: candidateSentence(point) })
    },
    [ghostPose, showGhostAt],
  )

  useEffect(() => {
    show({ candidate: candidateRef.current })
  }, [show])

  return { candidateRef, showGhostAt, moveCandidate }
}

interface PointerFollowingGhost {
  readonly follow: (raw: Point) => void
  /** Drops the last pointer point, so the ghost follows the candidate until the pointer moves. */
  readonly forget: () => void
  /** Drops the last pointer point and draws the ghost at the candidate. */
  readonly leave: () => void
}

/**
 * Draws the ghost at the last raw pointer point, or at the candidate once the pointer has left the
 * plan. The ghost is drawn again whenever its pose changes: Alt pressed or released, a new snap
 * tolerance (zoom or the snap setting), or a new active floor. Keying the effect on the pose, not
 * on Alt alone, keeps the ghost current in all of those cases.
 */
function useGhostFollowingPointer(
  ghostPose: GhostPose,
  candidateRef: MutableRefObject<Point>,
): PointerFollowingGhost {
  const { moveOutline } = useToolFeedback()
  const lastRawPoint = useRef<Point | null>(null)

  const drawGhost = useCallback((): void => {
    const raw = lastRawPoint.current ?? candidateRef.current
    moveOutline(placedChimneyFootprint(ghostPose(raw)))
  }, [candidateRef, ghostPose, moveOutline])

  useEffect(() => {
    drawGhost()
  }, [drawGhost])

  const follow = useCallback(
    (raw: Point): void => {
      lastRawPoint.current = raw
      drawGhost()
    },
    [drawGhost],
  )

  const forget = useCallback((): void => {
    lastRawPoint.current = null
  }, [])

  const leave = useCallback((): void => {
    forget()
    drawGhost()
  }, [drawGhost, forget])

  return { follow, forget, leave }
}

/** The pose function the ghost uses: it changes identity when Alt is pressed or released. */
function useGhostPose(poseAt: ReturnType<typeof useChimneyPose>): GhostPose {
  const altHeld = useHeldAltKey(true)
  return useCallback(
    (raw: Point): ChimneyPose => poseAt(raw, snapBypassed({ altKey: altHeld })),
    [altHeld, poseAt],
  )
}

interface KeyboardTakeover extends ChimneyKeyActions {
  readonly forgetPointer: () => void
}

/** The arrow keys and Enter, each of which makes the ghost follow the candidate, not the pointer. */
function useKeyboardTakingOverGhost(takeover: KeyboardTakeover): void {
  const { forgetPointer, moveCandidate, placeAt, ...rest } = takeover
  useChimneyToolKeys({
    ...rest,
    moveCandidate: (point) => {
      forgetPointer()
      moveCandidate(point)
    },
    placeAt: (point, bypassed) => {
      forgetPointer()
      placeAt(point, bypassed)
    },
  })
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
  const { feedback } = useToolFeedback()
  const { viewport } = useViewport()
  const poseAt = useChimneyPose()
  const ghostPose = useGhostPose(poseAt)

  const { candidateRef, showGhostAt, moveCandidate } = useCandidateGhost(ghostPose)
  const pointerGhost = useGhostFollowingPointer(ghostPose, candidateRef)

  function placeAt(point: Point, bypassed: boolean): void {
    if (floorId === null) return
    const pose = poseAt(point, bypassed)
    const placement = chimneyPlacement(session.getProject(), floorId, pose)
    if ('refusal' in placement) {
      if (placement.refusal === 'occupied') showGhostAt(pose, { notice: OCCUPIED_SENTENCE })
      return
    }
    session.dispatch(addChimney(placement.chimney))
    selection.setSelection([{ kind: CHIMNEY_KIND_ID, id: placement.chimney.id }])
    showGhostAt(pose, { announcement: CHIMNEY_PLACED_SENTENCE, transient: true })
  }

  useKeyboardTakingOverGhost({
    candidateRef,
    moveCandidate,
    placeAt,
    canPlace: floorId !== null,
    forgetPointer: pointerGhost.forget,
  })

  function onPointerDown(event: PointerEvent<HTMLCanvasElement>): void {
    if (event.button !== PRIMARY_BUTTON) return
    placeAt(eventToWorld(event, viewport), snapBypassed(event))
  }

  function onPointerMove(event: PointerEvent<HTMLCanvasElement>): void {
    if (feedback.transient) showGhostAt(ghostPose(candidateRef.current))
    pointerGhost.follow(eventToWorld(event, viewport))
  }

  return { onPointerDown, onPointerMove, onPointerLeave: pointerGhost.leave }
}
