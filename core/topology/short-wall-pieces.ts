import { midpoint, pointBetween } from '../geometry/point'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'

import type { WallFootprint } from './wall-footprint'
import type { GraphEdge, PlanarGraph } from './wall-graph'

/**
 * The footprints as they are drawn, with no face that runs backward (ADR-0331, decision 5). A piece
 * can be shorter than what the walls at its ends take from it. A piece with one backward face ends
 * in a triangle, and a piece with two draws nothing.
 */
export function withoutBackwardFaces(
  { vertices, edges }: PlanarGraph,
  footprints: readonly WallFootprint[],
): WallFootprint[] {
  return footprints.map((footprint, index) => {
    const { a, b } = edges[index] as GraphEdge
    const along = subtract(vertices[b] as Point, vertices[a] as Point)
    return withoutBackwardFace(footprint, along)
  })
}

/** Each face lies parallel to `along`, so a face reaches forward where it follows that direction. */
function withoutBackwardFace(footprint: WallFootprint, along: Point): WallFootprint {
  const { aPlus, aMinus, bPlus, bMinus } = footprint
  const plusReach = dot(subtract(bPlus, aPlus), along)
  const minusReach = dot(subtract(bMinus, aMinus), along)
  // The reaches are products with the length of the piece, and so is the tolerance.
  const noReach = LENGTH_TOLERANCE_MM * Math.hypot(along.x, along.y)
  if (Math.min(plusReach, minusReach) >= -noReach) return footprint
  if (Math.max(plusReach, minusReach) <= noReach) {
    const middle = midpoint(midpoint(aPlus, bPlus), midpoint(aMinus, bMinus))
    return { aPlus: middle, aMinus: middle, bPlus: middle, bMinus: middle }
  }
  // The reach changes evenly from face to face, and the two ends cross where it is zero.
  const crossing = pointBetween(aPlus, aMinus, plusReach / (plusReach - minusReach))
  return plusReach < 0
    ? { ...footprint, aPlus: crossing, bPlus: crossing }
    : { ...footprint, aMinus: crossing, bMinus: crossing }
}
