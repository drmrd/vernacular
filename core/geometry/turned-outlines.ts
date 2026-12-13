import type { Point } from '../model/types'

import { leftPerp, shift } from './vector'

const FULL_TURN = Math.PI * 2

/** The corners, counterclockwise, of a square `width` wide centered on `center`, one side parallel to `axis`. */
export function squareOutline(center: Point, width: number, axis: Point): Point[] {
  return rectangleOutline(center, axis, { along: width, across: width })
}

/** The corners, counterclockwise, of a rectangle `along` long and `across` wide, centered and turned to `axis`. */
export function rectangleOutline(
  center: Point,
  axis: Point,
  { along, across }: { along: number; across: number },
): Point[] {
  const side = leftPerp(axis)
  const reach = (lengthwise: number, crosswise: number): Point =>
    shift(shift(center, axis, lengthwise), side, crosswise)
  return [
    reach(-along / 2, -across / 2),
    reach(along / 2, -across / 2),
    reach(along / 2, across / 2),
    reach(-along / 2, across / 2),
  ]
}

/** The corners, counterclockwise from the +x direction, of a regular polygon of `cornerCount` on `radius`. */
export function regularPolygonOutline(center: Point, radius: number, cornerCount: number): Point[] {
  return Array.from({ length: cornerCount }, (_, corner) => {
    const angle = (FULL_TURN * corner) / cornerCount
    return shift(center, { x: Math.cos(angle), y: Math.sin(angle) }, radius)
  })
}
