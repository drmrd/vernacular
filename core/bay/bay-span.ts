import { pointOnSegment, segmentIntersection } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathEnd, pathStart, projectOntoPath, wallPath, type WallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import { overlapsAnySpan } from '../model/opening-overlap'
import type { Floor, Point } from '../model/types'
import { BAY_MESSAGES, type BayMessage } from './bay-messages'

/** A stretch of the host wall, in millimeters from the start of the wall. */
export interface BayStretch {
  readonly from: number
  readonly to: number
}

/** The stretch of the host wall that the bay takes. */
export function bayStretch(bay: Pick<Bay, 'position' | 'width'>): BayStretch {
  const half = bay.width / 2
  return { from: bay.position - half, to: bay.position + half }
}

/** The points where `other` crosses the host wall or ends on it. */
function meetingPoints(host: WallPath, other: WallPath): Point[] {
  const [start, end] = [pathStart(host), pathEnd(host)]
  const ends = [pathStart(other), pathEnd(other)]
  const crossing = segmentIntersection(start, end, ends[0] as Point, ends[1] as Point)
  return [
    ...ends.filter((point) => pointOnSegment(point, start, end, LENGTH_TOLERANCE_MM)),
    ...(crossing === null ? [] : [crossing]),
  ]
}

/**
 * Where the other walls meet the host wall of the bay, in millimeters from its start. None when
 * the bay has no host wall.
 */
export function junctionsOnHostWall(bay: Bay, walls: Floor['walls']): number[] {
  const hostWall = walls.find((wall) => wall.id === bay.hostWallId)
  if (hostWall === undefined) return []
  const host = wallPath(hostWall)
  return walls
    .filter((wall) => wall !== hostWall)
    .flatMap((wall) => meetingPoints(host, wallPath(wall)))
    .map((point) => projectOntoPath(host, point).along)
}

function crossesAJunction(bay: Bay, walls: Floor['walls']): boolean {
  const { from, to } = bayStretch(bay)
  return junctionsOnHostWall(bay, walls).some(
    (along) => along > from + LENGTH_TOLERANCE_MM && along < to - LENGTH_TOLERANCE_MM,
  )
}

/** The message of what the bay would stand across on its wall, or undefined for nothing. */
export function checkBaySpan(
  bay: Bay,
  floor: Pick<Floor, 'walls' | 'openings' | 'bays'>,
): BayMessage | undefined {
  if (overlapsAnySpan(bay, floor.openings)) return BAY_MESSAGES.acrossAnOpening
  if (overlapsAnySpan(bay, floor.bays ?? [])) return BAY_MESSAGES.acrossAnotherBay
  if (crossesAJunction(bay, floor.walls)) return BAY_MESSAGES.acrossAJunction
  return undefined
}
