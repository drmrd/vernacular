import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { pathLength, wallPath } from '../geometry/wall-path'
import { neighborEdgeLimits, type HostedSpan } from '../model/opening-overlap'
import type { Wall } from '../model/types'
import { keptOnHostWall, openingsAsDrawn } from './openings'

/** What an opening shares its floor with, as far as its place on its wall goes. */
export interface OpeningSurroundings {
  readonly walls: readonly Wall[]
  readonly openings: readonly HostedSpan[]
  /** The bays where the floor draws them. */
  readonly bays: readonly HostedSpan[]
}

/** A free stretch of a wall, in millimeters from the start of the wall. */
export interface WallRoom {
  readonly from: number
  readonly to: number
}

/**
 * The free stretch of its wall that the opening stands in: up to the nearest neighbor on each side,
 * or to the end of the wall. Unbounded at the ends when the wall is not among those given.
 */
export function roomOfOpening(
  opening: HostedSpan,
  { walls, openings, bays }: OpeningSurroundings,
): WallRoom {
  const { leftLimit, rightLimit } = neighborEdgeLimits(keptOnHostWall(opening, walls), [
    ...openingsAsDrawn(openings, walls),
    ...bays,
  ])
  const hostWall = walls.find((wall) => wall.id === opening.hostWallId)
  if (hostWall === undefined) return { from: leftLimit, to: rightLimit }
  return {
    from: Math.max(0, leftLimit),
    to: Math.min(pathLength(wallPath(hostWall)), rightLimit),
  }
}

/**
 * Where the center of the opening goes for it to become this wide. When the width fits where the
 * opening is drawn, that is its stored position, which may lie past the end of a shortened wall.
 * Otherwise it is as far along the wall as the neighbor or the wall end in the way asks for. Null
 * when the stretch it stands in is too short. It never jumps over a neighbor.
 */
export function positionForWidth(
  opening: HostedSpan,
  width: number,
  surroundings: OpeningSurroundings,
): number | null {
  const { from, to } = roomOfOpening(opening, surroundings)
  if (width > to - from + LENGTH_TOLERANCE_MM) return null
  const half = width / 2
  const drawnPosition = keptOnHostWall(opening, surroundings.walls).position
  const position = Math.max(from + half, Math.min(drawnPosition, to - half))
  return position === drawnPosition ? opening.position : position
}
