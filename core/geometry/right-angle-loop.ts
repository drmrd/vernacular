import type { Point } from '../model/types'
import { cornerOnNeighborLine, nextOf, previousOf } from './convex-loop-rules'
import { distance } from './point'
import { polygonArea } from './polygon'
import { pointOnSegment, segmentIntersection } from './segment'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { crossProduct, dot, leftTurn, subtract, unit } from './vector'

export type RightAngleLoopFault = 'crosses-itself' | 'not-square'

interface Side {
  start: Point
  end: Point
}

function sidesOf(corners: readonly Point[]): Side[] {
  return corners.map((start, index) => ({ start, end: nextOf(corners, index, start) }))
}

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

function hasEndOn(side: Side, other: Side): boolean {
  return [side.start, side.end].some((end) =>
    pointOnSegment(end, other.start, other.end, LENGTH_TOLERANCE_MM),
  )
}

function sidesTouch(side: Side, other: Side): boolean {
  return (
    hasEndOn(side, other) ||
    hasEndOn(other, side) ||
    segmentIntersection(side.start, side.end, other.start, other.end) !== null
  )
}

/** Whether two sides that are not neighbors cross or touch. */
function crossesItself(corners: readonly Point[]): boolean {
  const sides = sidesOf(corners)
  return sides.some((side, index) => {
    // The last side meets the first one at a corner, so only the first side leaves it out.
    const laterSidesApart = sides.slice(index + 2, index === 0 ? -1 : undefined)
    return laterSidesApart.some((other) => sidesTouch(side, other))
  })
}

/** Compares with the longest side, so that small errors at the corners cannot add up to a slant. */
function isSquareToLongestSide(corners: readonly Point[]): boolean {
  const sides = sidesOf(corners)
  const longest = sides.reduce((longer, side) =>
    distance(side.start, side.end) > distance(longer.start, longer.end) ? side : longer,
  )
  const direction = unit(subtract(longest.end, longest.start))
  return sides.every(({ start, end }) => {
    const run = subtract(end, start)
    const slant = Math.min(Math.abs(crossProduct(direction, run)), Math.abs(dot(direction, run)))
    return slant <= LENGTH_TOLERANCE_MM
  })
}

/** Why a loop with an inside corner is not a simple right-angled loop, or undefined when it is one. */
export function rightAngleLoopFault(corners: readonly Point[]): RightAngleLoopFault | undefined {
  if (crossesItself(corners)) return 'crosses-itself'
  return hasStraightCorner(corners) || !isSquareToLongestSide(corners) ? 'not-square' : undefined
}
