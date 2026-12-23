import { dot } from '../geometry/vector'
import { tangentAlong, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { clampOpeningMove, type HostedSpan } from '../model/opening-overlap'
import type { Point } from '../model/types'
import { mapIds } from '../elements/project-slices'
import { type BayFloor, drawnBays, drawnOpenings, slidOntoHostWall } from './bay-placement'
import { junctionsOnHostWall } from './bay-span'

/** The places where other walls meet the host wall of the bay, as spans of no width. */
function junctionSpans(bay: Bay, floor: BayFloor): HostedSpan[] {
  const { hostWallId } = bay
  return junctionsOnHostWall(bay, floor.walls).map((position) => ({
    id: '',
    hostWallId,
    position,
    width: 0,
  }))
}

/** How far the bay can go from the place where it is drawn toward `distance` along its host wall. */
function freeDistance(
  drawn: Bay,
  floor: BayFloor,
  { standing, distance }: { standing: readonly HostedSpan[]; distance: number },
): number {
  const position = clampOpeningMove(drawn, drawn.position + distance, standing)
  return slidOntoHostWall({ ...drawn, position }, floor).position - drawn.position
}

/**
 * How far the named bays go along each host wall, by the id of the wall: the part of `delta` that
 * runs along the wall, or less where one of them would come too near a wall end, cross a wall that
 * meets the host wall, or cross an opening or a bay that is not moved, where those are drawn.
 */
function distancesByWall(floor: BayFloor, named: ReadonlySet<string>, delta: Point) {
  const standingBays = drawnBays(floor).filter((bay) => !named.has(bay.id))
  const distances = new Map<string, number>()
  for (const bay of (floor.bays ?? []).filter((candidate) => named.has(candidate.id))) {
    const hostWall = floor.walls.find((wall) => wall.id === bay.hostWallId)
    if (hostWall === undefined) continue
    const drawn = slidOntoHostWall(bay, floor)
    const distance = dot(delta, tangentAlong(wallPath(hostWall), drawn.position))
    const openings = drawnOpenings(hostWall, floor.openings)
    const standing = [...openings, ...junctionSpans(bay, floor), ...standingBays]
    const free = freeDistance(drawn, floor, { standing, distance })
    const shortest = distances.get(hostWall.id) ?? free
    distances.set(hostWall.id, Math.abs(free) < Math.abs(shortest) ? free : shortest)
  }
  return distances
}

/**
 * The bays of the floor with the named ones slid along their host walls by `delta`. The named bays
 * of one wall move by the same distance from where they are drawn, so they keep their spacing and
 * stop together. A bay that does not move keeps its record. The same array when none is named.
 */
export function baysSlidAlongHostWalls(
  floor: BayFloor & { bays: Bay[] },
  named: ReadonlySet<string>,
  delta: Point,
): Bay[] {
  const distances = distancesByWall(floor, named, delta)
  return mapIds(floor.bays, named, (bay) => {
    const distance = distances.get(bay.hostWallId) ?? 0
    if (distance === 0) return bay
    const drawn = slidOntoHostWall(bay, floor)
    return { ...drawn, position: drawn.position + distance }
  })
}
