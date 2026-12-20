import {
  cornerOnNeighborLine,
  nextOf,
  previousOf,
  woundConvexLoop,
} from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { createRoof } from './create-roof'
import type { RoofStartingValues } from './roof-on-corners'
import { acceptedRoof, MINIMUM_ROOF_EDGE_LENGTH_MM, MINIMUM_ROOF_EDGES } from './roof-rules'

export type OutlineRoofRefusal = 'too-few-corners' | 'turns-inward' | 'roof-rule'

export type OutlineRoof = { readonly roof: Roof } | { readonly refusal: OutlineRoofRefusal }

function closerThanShortestEdge(first: Point, second: Point): boolean {
  return distance(first, second) < MINIMUM_ROOF_EDGE_LENGTH_MM
}

/**
 * A corner closer to the last kept corner than the shortest roof edge counts as a repeat of it, and
 * so does a last corner that closes back onto the first.
 */
function withoutRepeatedCorners(corners: readonly Point[]): Point[] {
  const kept: Point[] = []
  for (const corner of corners) {
    const last = kept.at(-1)
    if (last === undefined || !closerThanShortestEdge(last, corner)) kept.push(corner)
  }
  while (kept.length > 1 && closerThanShortestEdge(kept[kept.length - 1]!, kept[0]!)) kept.pop()
  return kept
}

function everyCornerFinite(corners: readonly Point[]): boolean {
  return corners.every((corner) => Number.isFinite(corner.x) && Number.isFinite(corner.y))
}

/**
 * A corner on the line of its neighbors but not between them turns back along the line, so it is
 * kept for the convexity check to refuse.
 */
function cornerInLineBetween(before: Point, corner: Point, after: Point): boolean {
  return (
    cornerOnNeighborLine(before, corner, after) &&
    dot(subtract(corner, before), subtract(after, corner)) > 0
  )
}

function withoutInLineCorners(corners: readonly Point[]): Point[] {
  return corners.filter(
    (corner, index) =>
      !cornerInLineBetween(
        previousOf(corners, index, corner),
        corner,
        nextOf(corners, index, corner),
      ),
  )
}

function outlineConvex(roof: Roof): boolean {
  try {
    woundConvexLoop(roof.outline, 'roof')
    return true
  } catch {
    return false
  }
}

/**
 * A hip roof with every edge an eave on the corners, with repeated and in-line corners dropped and
 * wound counterclockwise, or the reason no such roof is given.
 */
export function outlineRoof(corners: readonly Point[], values: RoofStartingValues): OutlineRoof {
  if (!everyCornerFinite(corners)) return { refusal: 'roof-rule' }
  const kept = withoutInLineCorners(withoutRepeatedCorners(corners))
  if (kept.length < MINIMUM_ROOF_EDGES) return { refusal: 'too-few-corners' }
  const roof = createRoof({
    edges: kept.map((start) => ({ start })),
    pitch: values.pitch,
    overhang: values.overhang,
  })
  if (!outlineConvex(roof)) return { refusal: 'turns-inward' }
  const accepted = acceptedRoof(roof)
  return accepted === undefined ? { refusal: 'roof-rule' } : { roof: accepted }
}
