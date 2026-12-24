import { midpoint } from '../geometry/point'
import { expandBounds, planBoundsOf, planBoundsOverlap } from '../geometry/plan-bounds'
import { polygonArea } from '../geometry/polygon'
import { pointInRegion, type PlanRegion } from '../geometry/region-difference'
import { ringEdges, splitEdges, type PlanEdge } from '../geometry/ring-edges'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { leftNormal, shift } from '../geometry/vector'
import type { Point } from '../model/types'
import type { Room } from '../topology/rooms'

type RoomArea = Pick<Room, 'outerPolygon' | 'holes'>

/** Far enough from a side to cross another outline that runs along it within the length tolerance. */
const JUST_OUTSIDE_MM = 2 * LENGTH_TOLERANCE_MM

function boxesMeet(outline: readonly Point[], other: readonly Point[]): boolean {
  const bounds = planBoundsOf(outline)
  const otherBounds = planBoundsOf(other)
  return (
    bounds !== null &&
    otherBounds !== null &&
    planBoundsOverlap(expandBounds(bounds, JUST_OUTSIDE_MM), otherBounds)
  )
}

/** The rooms, less `room` itself, whose box meets the box of `room`: the ones worth an exact test. */
function nearbyRegions(room: RoomArea, rooms: readonly RoomArea[]): PlanRegion[] {
  return rooms
    .filter((other) => other !== room && boxesMeet(room.outerPolygon, other.outerPolygon))
    .map((other) => ({ outline: other.outerPolygon, holes: other.holes ?? [] }))
}

/**
 * The stretches of the room's outer outline, in its direction, with another of the `rooms` just
 * outside them: inside that room's outer outline and in none of its holes.
 */
export function sharedSidesOf(room: RoomArea, rooms: readonly RoomArea[]): PlanEdge[] {
  const neighbors = nearbyRegions(room, rooms)
  const neighborSides = neighbors.flatMap(({ outline, holes }) =>
    [outline, ...holes].flatMap(ringEdges),
  )
  const outward = polygonArea(room.outerPolygon) < 0 ? JUST_OUTSIDE_MM : -JUST_OUTSIDE_MM
  const sides = ringEdges(room.outerPolygon).filter(({ from, to }) => !pointsCoincide(from, to))
  return splitEdges(sides, neighborSides).filter(({ from, to }) => {
    const justOutside = shift(midpoint(from, to), leftNormal(from, to), outward)
    return neighbors.some((neighbor) => pointInRegion(justOutside, neighbor))
  })
}
