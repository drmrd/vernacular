import { roofRectangleCorners, type Point, type RoofRectangle } from '../../core'
import type { ToolFeedback } from '../tools/tool-feedback-context'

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
  setCandidate(point: Point): void
  /** Replaces the feedback with this one and the candidate. */
  show(feedback: ToolFeedback): void
  /** Every corner set so far, in the order set. */
  all(): readonly RectangleCorner[]
  /** Appends a corner to the outline being drawn. */
  add(corner: RectangleCorner): void
  /** Takes the corner set last off the outline being drawn. */
  removeLast(): void
  /** Forgets every corner and the outline drawn from them, and shows this feedback instead. */
  drop(feedback?: ToolFeedback): void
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
