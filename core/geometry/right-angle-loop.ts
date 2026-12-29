import type { Point } from '../model/types'
import { cornerOnNeighborLine, nextOf, previousOf } from './convex-loop-rules'
import { distance } from './point'
import { polygonArea } from './polygon'
import { crossesItself, ringEdges } from './ring-edges'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { crossProduct, dot, leftTurn, subtract, unit } from './vector'

export type RightAngleLoopFault = 'crosses-itself' | 'not-square'

function hasStraightCorner(corners: readonly Point[]): boolean {
  return corners.some((corner, index) =>
    cornerOnNeighborLine(
      previousOf(corners, index, corner),
      corner,
      nextOf(corners, index, corner),
    ),
  )
}

/** The corners of the loop, in either winding, that turn the other way from the loop. */
export function insideCornersOf(corners: readonly Point[]): Point[] {
  const winding = polygonArea(corners) < 0 ? -1 : 1
  return corners.filter((corner, index) => {
    const before = previousOf(corners, index, corner)
    const after = nextOf(corners, index, corner)
    return (
      winding * leftTurn(before, corner, after) < 0 && !cornerOnNeighborLine(before, corner, after)
    )
  })
}

/** True when the loop, in either winding, has a corner that turns the other way from the loop. */
export function hasInsideCorner(corners: readonly Point[]): boolean {
  return insideCornersOf(corners).length > 0
}

/** Compares with the longest side, so that small errors at the corners cannot add up to a slant. */
function isSquareToLongestSide(corners: readonly Point[]): boolean {
  const sides = ringEdges(corners)
  const longest = sides.reduce((longer, side) =>
    distance(side.from, side.to) > distance(longer.from, longer.to) ? side : longer,
  )
  const direction = unit(subtract(longest.to, longest.from))
  return sides.every(({ from, to }) => {
    const run = subtract(to, from)
    const slant = Math.min(Math.abs(crossProduct(direction, run)), Math.abs(dot(direction, run)))
    return slant <= LENGTH_TOLERANCE_MM
  })
}

/** Why a loop with an inside corner is not a simple right-angled loop, or undefined when it is one. */
export function rightAngleLoopFault(corners: readonly Point[]): RightAngleLoopFault | undefined {
  if (crossesItself(corners)) return 'crosses-itself'
  return hasStraightCorner(corners) || !isSquareToLongestSide(corners) ? 'not-square' : undefined
}
