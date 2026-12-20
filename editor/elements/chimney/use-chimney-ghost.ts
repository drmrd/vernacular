import { useCallback, useEffect, useRef, type MutableRefObject } from 'react'
import { placedChimneyFootprint, type ChimneyPose, type Point } from '../../../core'
import { candidateSentence } from '../../plan/keyboard-candidate'
import { useHeldAltKey } from '../../plan/use-held-alt-key'
import { useToolFeedback, type ToolFeedback } from '../../tools/tool-feedback-context'
import { snapBypassed } from './chimney-snap-bypass'
import type { ChimneyPoseAt, ChimneyToolPose } from './use-chimney-pose'

const PLAN_ORIGIN: Point = { x: 0, y: 0 }

export interface ChimneyGhost {
  /** The point the arrow keys move and Enter places at. */
  readonly candidateRef: MutableRefObject<Point>
  /** Makes a point the candidate and shows the ghost there, announcing it. */
  readonly moveCandidate: (point: Point) => void
  /** Shows the ghost at a pose, with the notice or announcement that goes with it. */
  readonly showAt: (pose: ChimneyPose, message: ToolFeedback) => void
  /** Says a sentence and keeps the ghost where it is. */
  readonly announce: (sentence: string) => void
  /** The raw point the ghost follows: the pointer's, or else the candidate. */
  readonly followedPoint: () => Point
  /** The pose the ghost shows at the point it follows. */
  readonly followedPose: () => ChimneyToolPose
  readonly followPointer: (raw: Point) => void
  /** Gives the ghost back to the candidate, from its next redraw until the pointer moves. */
  readonly forgetPointer: () => void
  /** Gives the ghost back to the candidate and redraws it there at once. */
  readonly leavePlan: () => void
}

/**
 * The pose the ghost shows for a raw point. Its identity changes whenever the pose rules change:
 * Alt, the snap radius (zoom or the snap setting), the active floor, or the rotation the tool holds.
 */
function useGhostPoseAt(poseAt: ChimneyPoseAt): (raw: Point) => ChimneyToolPose {
  const altHeld = useHeldAltKey(true)
  return useCallback((raw) => poseAt(raw, snapBypassed({ altKey: altHeld })), [altHeld, poseAt])
}

interface FollowedPoint {
  readonly candidateRef: MutableRefObject<Point>
  readonly followedPoint: () => Point
  /** Makes the ghost follow the pointer, which last moved to `raw` over the plan. */
  readonly follow: (raw: Point) => void
  /** Gives the ghost back to the candidate until the pointer moves again. */
  readonly forget: () => void
}

function useFollowedPoint(): FollowedPoint {
  const candidateRef = useRef<Point>(PLAN_ORIGIN)
  const pointerRef = useRef<Point | null>(null)
  const followedPoint = useCallback((): Point => pointerRef.current ?? candidateRef.current, [])
  const follow = useCallback((raw: Point): void => {
    pointerRef.current = raw
  }, [])
  const forget = useCallback((): void => {
    pointerRef.current = null
  }, [])
  return { candidateRef, followedPoint, follow, forget }
}

/** Draws the ghost at the followed point, again whenever the pose rules change, and speaks for it. */
function useGhostDrawing(poseAt: ChimneyPoseAt, { candidateRef, followedPoint }: FollowedPoint) {
  const { show, moveOutline } = useToolFeedback()
  const ghostPoseAt = useGhostPoseAt(poseAt)

  const showCandidateOnly = useCallback((): void => {
    show({ candidate: candidateRef.current })
  }, [candidateRef, show])

  const followedPose = useCallback(
    (): ChimneyToolPose => ghostPoseAt(followedPoint()),
    [followedPoint, ghostPoseAt],
  )

  const redraw = useCallback((): void => {
    moveOutline(placedChimneyFootprint(followedPose()))
  }, [followedPose, moveOutline])

  // `show` replaces the feedback, outline included, so on arming it has to run before the redraw.
  useEffect(showCandidateOnly, [showCandidateOnly])
  useEffect(redraw, [redraw])

  function showAt(pose: ChimneyPose, message: ToolFeedback): void {
    show({ candidate: candidateRef.current, outline: placedChimneyFootprint(pose), ...message })
  }

  function announce(announcement: string): void {
    showAt(followedPose(), { announcement })
  }

  return { followedPose, showCandidateOnly, redraw, showAt, announce }
}

/**
 * The keyboard candidate and the ghost, the outline of the stack the tool would place. The last
 * input wins: the ghost follows the pointer while it moves over the plan, and an arrow key, Enter,
 * or the pointer leaving the plan keeps it at the candidate until the pointer moves again. A change
 * of the pose rules redraws the ghost for the point it already follows.
 */
export function useChimneyGhost(poseAt: ChimneyPoseAt): ChimneyGhost {
  const { feedback } = useToolFeedback()
  const followed = useFollowedPoint()
  const { candidateRef, followedPoint, follow, forget: forgetPointer } = followed
  const drawing = useGhostDrawing(poseAt, followed)
  const { followedPose, showCandidateOnly, redraw, showAt, announce } = drawing

  function moveCandidate(point: Point): void {
    forgetPointer()
    candidateRef.current = point
    announce(candidateSentence(point))
  }

  function followPointer(raw: Point): void {
    follow(raw)
    if (feedback.transient) showCandidateOnly()
    redraw()
  }

  function leavePlan(): void {
    forgetPointer()
    redraw()
  }

  return {
    candidateRef,
    moveCandidate,
    showAt,
    announce,
    followedPoint,
    followedPose,
    followPointer,
    forgetPointer,
    leavePlan,
  }
}
