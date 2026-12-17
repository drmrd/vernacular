import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, leftPerp, shift, subtract, unit } from '../geometry/vector'
import { acceptedRoofOn, type RoofStartingValues } from './roof-on-corners'

const PLAN_AXIS: Point = { x: 1, y: 0 }

/** Two opposite corners of a roof rectangle, and the direction its sides run along. */
export interface RoofRectangle {
  readonly first: Point
  readonly second: Point
  /** A unit direction that two sides run parallel to; the plan x axis when absent. */
  readonly along?: Point
}

/**
 * The four corners of the rectangle, wound counterclockwise, with `first` and `second` two places
 * apart. Gives no corners when the two corners share a point or a line along or square to the
 * direction.
 */
export function roofRectangleCorners(rectangle: RoofRectangle): Point[] {
  const along = unit(rectangle.along ?? PLAN_AXIS)
  const across = leftPerp(along)
  const offset = subtract(rectangle.second, rectangle.first)
  const lengthAlong = dot(offset, along)
  const lengthAcross = dot(offset, across)
  if (Math.abs(lengthAlong) <= LENGTH_TOLERANCE_MM) return []
  if (Math.abs(lengthAcross) <= LENGTH_TOLERANCE_MM) return []
  const alongCorner = shift(rectangle.first, along, lengthAlong)
  const acrossCorner = shift(rectangle.first, across, lengthAcross)
  const turnsLeft = lengthAlong * lengthAcross > 0
  return turnsLeft
    ? [rectangle.first, alongCorner, rectangle.second, acrossCorner]
    : [rectangle.first, acrossCorner, rectangle.second, alongCorner]
}

/** A hip roof on the rectangle with every edge an eave, or undefined when no such roof is valid. */
export function rectangleRoof(
  rectangle: RoofRectangle,
  values: RoofStartingValues,
): Roof | undefined {
  return acceptedRoofOn(roofRectangleCorners(rectangle), values)
}
