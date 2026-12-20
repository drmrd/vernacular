import { roofRectangleCorners, type Point, type RoofRectangle } from '../../core'
import type { ToolFeedback } from '../tools/tool-feedback-context'
import type { ScreenPoint } from './viewport'

/** A corner of the outline being drawn, with the direction of the wall face it snapped to, if any. */
export interface RectangleCorner {
  readonly point: Point
  readonly along?: Point
}

/** The rectangle follows the face the first corner snapped to, else the second's, else the axes. */
export function rectangleFromCorners(
  first: RectangleCorner,
  second: RectangleCorner,
): RoofRectangle {
  const along = first.along ?? second.along
  return { first: first.point, second: second.point, ...(along ? { along } : {}) }
}

/** The corners of the outline being drawn and the keyboard candidate, both shown as feedback. */
export interface RectangleCorners {
  first(): RectangleCorner | undefined
  setFirst(corner: RectangleCorner): void
  candidate(): Point
  /** Moves the candidate to a point that still has to snap. */
  setCandidate(point: Point): void
  /** The corner the candidate rests on, or undefined once an arrow key has moved it. */
  candidateCorner(): RectangleCorner | undefined
  /** Rests the candidate on a corner just set, which it keeps whole. */
  setCandidateCorner(corner: RectangleCorner): void
  /** Rests the candidate on the corner under the pointer, which it keeps whole. */
  followPointer(corner: RectangleCorner): void
  /** Whether the candidate rests where a pointer move left it. */
  candidateFollowsPointer(): boolean
  /** Records where the pointer is, and says whether it moved any distance to get there. */
  pointerMovedTo(position: ScreenPoint): boolean
  /** Replaces the feedback with this one and the candidate. */
  show(feedback: ToolFeedback): void
  /** Moves the outline and the candidate and keeps the sentence shown, without saying it again. */
  moveOutline(outline: readonly Point[] | undefined): void
  /** Every corner set so far, in the order set. */
  all(): readonly RectangleCorner[]
  /** Appends a corner to the outline being drawn. */
  add(corner: RectangleCorner): void
  /** Takes the corner set last off the outline being drawn. */
  removeLast(): void
  /** Forgets every corner and the outline drawn from them, and shows this feedback instead. */
  drop(feedback?: ToolFeedback): void
}

/**
 * The corner Enter sets. The corner the candidate rests on has snapped already, and a second snap
 * could move it to another one, so only a candidate that an arrow key moved snaps.
 */
export function cornerAtCandidate(
  corners: RectangleCorners,
  snap: (point: Point) => RectangleCorner,
): RectangleCorner {
  return corners.candidateCorner() ?? snap(corners.candidate())
}

/** Sets the first corner when none exists and returns undefined, else returns the rectangle to place. */
export function advanceCorners(
  corners: RectangleCorners,
  corner: RectangleCorner,
): RoofRectangle | undefined {
  const first = corners.first()
  if (first === undefined) {
    corners.setFirst(corner)
    return undefined
  }
  return rectangleFromCorners(first, corner)
}

/** The outline from the first corner to this one, or undefined before the first corner exists. */
export function outlineTo(corners: RectangleCorners, corner: RectangleCorner): Point[] | undefined {
  const first = corners.first()
  return first && roofRectangleCorners(rectangleFromCorners(first, corner))
}
