import { useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import { placedChimneyFootprint, type ChimneyPose, type Point } from '../../../core'
import { candidateSentence } from '../../plan/keyboard-candidate'
import { useHeldAltKey } from '../../plan/use-held-alt-key'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { snapBypassed } from './chimney-snap-bypass'
import type { ChimneyPoseAt } from './use-chimney-pose'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

export interface ChimneyGhost {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Makes a point the candidate and shows the ghost there, announcing it. */
  readonly moveCandidate: (point: Point) => void
  /** Shows the ghost at a pose, with the notice or announcement that goes with it. */
  readonly showAt: (pose: ChimneyPose, message: ToolFeedback) => void
  readonly followPointer: (raw: Point) => void
  /** Gives the ghost back to the candidate, from its next redraw until the pointer moves. */
  readonly forgetPointer: () => void
  /** Gives the ghost back to the candidate and redraws it there at once. */
  readonly leavePlan: () => void
}

/**
 * The pose the ghost shows for a raw point. Its identity changes whenever the pose rules change:
 * Alt, the snap radius (zoom or the snap setting), or the active floor.
 */
function useGhostPoseAt(poseAt: ChimneyPoseAt): (raw: Point) => ChimneyPose {
  const altHeld = useHeldAltKey(true)
  return useCallback((raw) => poseAt(raw, snapBypassed({ altKey: altHeld })), [altHeld, poseAt])
}

/**
 * The keyboard candidate and the ghost, the outline of the stack the tool would place. The last
 * input wins: the ghost follows the pointer while it moves over the plan, and an arrow key, Enter,
 * or the pointer leaving the plan keeps it at the candidate until the pointer moves again. A change
 * of the pose rules redraws the ghost for the point it already follows.
 */
export function useChimneyGhost(poseAt: ChimneyPoseAt): ChimneyGhost {
  const { feedback, show, moveOutline } = useToolFeedback()
  const ghostPoseAt = useGhostPoseAt(poseAt)
  const candidateRef = useRef<Point>(PLAN_ORIGIN)
  const pointerRef = useRef<Point | null>(null)

  const showCandidateOnly = useCallback((): void => {
    show({ candidate: candidateRef.current })
  }, [show])

  const redraw = useCallback((): void => {
    const followed = pointerRef.current ?? candidateRef.current
    moveOutline(placedChimneyFootprint(ghostPoseAt(followed)))
  }, [ghostPoseAt, moveOutline])

  // `show` replaces the feedback, outline included, so on arming it has to run before the redraw.
  useEffect(showCandidateOnly, [showCandidateOnly])
  useEffect(redraw, [redraw])

  function showAt(pose: ChimneyPose, message: ToolFeedback): void {
    show({ candidate: candidateRef.current, outline: placedChimneyFootprint(pose), ...message })
  }

  function forgetPointer(): void {
    pointerRef.current = null
  }

  function moveCandidate(point: Point): void {
    forgetPointer()
    candidateRef.current = point
    showAt(ghostPoseAt(point), { announcement: candidateSentence(point) })
  }

  function followPointer(raw: Point): void {
    pointerRef.current = raw
    if (feedback.transient) showCandidateOnly()
    redraw()
  }

  function leavePlan(): void {
    forgetPointer()
    redraw()
  }

  return { candidateRef, moveCandidate, showAt, followPointer, forgetPointer, leavePlan }
}
