import { roofRectangleCorners, type Point, type RoofRectangle } from '../../../core'
import type { ToolFeedback } from '../../tools/tool-feedback-context'

/** A corner of the rectangle, with the direction of the wall face it snapped to, if any. */
export interface RoofCorner {
  readonly point: Point
  readonly along?: Point
}

/** The rectangle follows the face the first corner snapped to, else the second's, else the axes. */
export function roofRectangle(first: RoofCorner, second: RoofCorner): RoofRectangle {
  const along = first.along ?? second.along
  return { first: first.point, second: second.point, ...(along ? { along } : {}) }
}

/** The first corner of the rectangle being drawn and the keyboard candidate, both shown as feedback. */
export interface RoofCorners {
  first(): RoofCorner | undefined
  setFirst(corner: RoofCorner): void
  candidate(): Point
  setCandidate(point: Point): void
  /** Replaces the feedback with this one and the candidate. */
  show(feedback: ToolFeedback): void
  /** Forgets the first corner and the outline drawn from it, and shows this feedback instead. */
  drop(feedback?: ToolFeedback): void
}

/** Sets the first corner when none exists and returns undefined, else returns the rectangle to place. */
export function advanceCorners(
  corners: RoofCorners,
  corner: RoofCorner,
): RoofRectangle | undefined {
  const first = corners.first()
  if (first === undefined) {
    corners.setFirst(corner)
    return undefined
  }
  return roofRectangle(first, corner)
}

/** The outline from the first corner to this one, or undefined before the first corner exists. */
export function outlineTo(corners: RoofCorners, corner: RoofCorner): Point[] | undefined {
  const first = corners.first()
  return first && roofRectangleCorners(roofRectangle(first, corner))
}
