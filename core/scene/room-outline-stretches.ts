import { midpoint } from '../geometry/point'
import { expandBounds, planBoundsOf, planBoundsOverlap } from '../geometry/plan-bounds'
import { outsetEdges, polygonArea } from '../geometry/polygon'
import { pointInRegion, type PlanRegion } from '../geometry/region-difference'
import { ringEdges, splitEdges, type PlanEdge } from '../geometry/ring-edges'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { leftNormal, shift } from '../geometry/vector'
import type { SurfaceRef } from '../model/paint'
import type { Point } from '../model/types'
import { clearHolesOf } from '../topology/room-holes'
import type { PlanRoom } from '../topology/wall-face-records'

type RoomArea = Pick<PlanRoom, 'outerPolygon' | 'holes' | 'clearHoles'>

/** What tells where a room has a ceiling: in its clear outline and none of its voids, if at all. */
export type CeilingArea = Pick<PlanRoom, 'clearPolygon' | 'holes' | 'clearHoles' | 'openToSky'>

/** A stretch of a room's outer outline and the wall face that stands behind it. */
export interface OutlineWallFace extends PlanEdge {
  readonly wallId: string
  readonly side: Extract<SurfaceRef, { kind: 'wall-face' }>['side']
}

/** Far enough from a side to cross another outline that runs along it within the length tolerance. */
const PROBE_DISTANCE_MM = 2 * LENGTH_TOLERANCE_MM

function boxesMeet(outline: readonly Point[], other: readonly Point[]): boolean {
  const bounds = planBoundsOf(outline)
  const otherBounds = planBoundsOf(other)
  return (
    bounds !== null &&
    otherBounds !== null &&
    planBoundsOverlap(expandBounds(bounds, PROBE_DISTANCE_MM), otherBounds)
  )
}

/** The rooms, less `room` itself, whose box meets the box of `room`: the ones worth an exact test. */
function nearbyRegions(room: RoomArea, rooms: readonly RoomArea[]): PlanRegion[] {
  return rooms
    .filter((other) => other !== room && boxesMeet(room.outerPolygon, other.outerPolygon))
    .map((other) => ({ outline: other.outerPolygon, holes: clearHolesOf(other) }))
}

/** The sides of `outline`, in its direction, split where they meet the sides of the regions. */
function stretchesOf(outline: readonly Point[], regions: readonly PlanRegion[]): PlanEdge[] {
  const sides = ringEdges(outline).filter(({ from, to }) => !pointsCoincide(from, to))
  const cutters = regions.flatMap((region) => [region.outline, ...region.holes].flatMap(ringEdges))
  return splitEdges(sides, cutters)
}

/** The point at `distance` to the left of the middle of the stretch, or to its right if negative. */
function besideMiddle({ from, to }: PlanEdge, distance: number): Point {
  return shift(midpoint(from, to), leftNormal(from, to), distance)
}

/**
 * The stretches of the room's outer outline, in its direction, with another of the `rooms` just
 * outside them: inside that room's outer outline and in none of its voids.
 */
export function sharedSidesOf(room: RoomArea, rooms: readonly RoomArea[]): PlanEdge[] {
  const neighbors = nearbyRegions(room, rooms)
  const outward = polygonArea(room.outerPolygon) < 0 ? PROBE_DISTANCE_MM : -PROBE_DISTANCE_MM
  return stretchesOf(room.outerPolygon, neighbors).filter((stretch) => {
    const justOutside = besideMiddle(stretch, outward)
    return neighbors.some((neighbor) => pointInRegion(justOutside, neighbor))
  })
}

/**
 * The stretches of `outline`, in its direction, over the ceiling of one of the `roomsBelow`, which
 * then lies on both sides of the stretch. A stretch along the edge of a ceiling is not over it.
 */
export function sidesOverCeilingOf(
  outline: readonly Point[],
  roomsBelow: readonly CeilingArea[],
): PlanEdge[] {
  const ceilings = roomsBelow
    .filter((room) => room.openToSky !== true && boxesMeet(outline, room.clearPolygon))
    .map((room) => ({ outline: room.clearPolygon, holes: clearHolesOf(room) }))
  return stretchesOf(outline, ceilings).filter((stretch) => {
    const bothSides = [PROBE_DISTANCE_MM, -PROBE_DISTANCE_MM].map((side) =>
      besideMiddle(stretch, side),
    )
    return ceilings.some((ceiling) => bothSides.every((point) => pointInRegion(point, ceiling)))
  })
}

/**
 * The sides of the room's outer outline, in its direction, that run along the outward face of a
 * wall, each with that face. A side on the center line of a wall between two rooms has none, nor
 * has the step between two walls of different thickness, nor any side of a custom outline.
 */
export function outerWallFacesOf({
  polygon,
  outlineWalls = [],
}: Pick<PlanRoom, 'polygon' | 'outlineWalls'>): OutlineWallFace[] {
  const outerSides = outsetEdges(
    polygon,
    outlineWalls.map((wall) => wall.outsetMm),
  )
  return outlineWalls.flatMap(({ wallId, outwardSide, outsetMm }, index) => {
    const outerSide = outerSides[index]
    if (outerSide === undefined || outsetMm === 0) return []
    return [{ ...outerSide, wallId, side: outwardSide === 'positive' ? 'left' : 'right' }]
  })
}
