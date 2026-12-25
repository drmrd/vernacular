import { areParallel, LENGTH_TOLERANCE_MM, snapToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, leftPerp, subtract, unit } from '../geometry/vector'
import { pathEnd, pathStart, wallPath } from '../geometry/wall-path'
import type { Point, Wall } from '../model/types'
import { effectiveWallThickness } from './construction-profile'

export interface WallUnderEdge {
  wallId: string
  thickness: number
  /** Millimeters from the edge line to the wall's center line, positive toward the roof's inside. */
  centerOffset: number
  /** The side of the wall, as the wall runs, whose normal points out of the roof outline. */
  exteriorSide: 'left' | 'right'
}

interface Candidate {
  wall: Wall
  thickness: number
  centerOffset: number
  overlap: number
}

function alongOverlap(wall: Wall, from: Point, to: Point): number {
  const along = unit(subtract(to, from))
  const path = wallPath(wall)
  const ends = [pathStart(path), pathEnd(path)].map((end) => dot(subtract(end, from), along))
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  return Math.min(length, Math.max(...ends)) - Math.max(0, Math.min(...ends))
}

function candidateUnder(wall: Wall, from: Point, to: Point): Candidate | undefined {
  const path = wallPath(wall)
  const start = pathStart(path)
  if (!areParallel(from, to, start, pathEnd(path))) return undefined
  const inward = leftPerp(unit(subtract(to, from)))
  const thickness = effectiveWallThickness(wall)
  const centerOffset = snapToDerivedGrid(dot(subtract(start, from), inward))
  const overlap = alongOverlap(wall, from, to)
  const touches = Math.abs(centerOffset) <= thickness / 2 + LENGTH_TOLERANCE_MM
  return touches && overlap > LENGTH_TOLERANCE_MM
    ? { wall, thickness, centerOffset, overlap }
    : undefined
}

/**
 * The wall that stands under a roof edge, running from `from` to `to` with the roof's inside on
 * its left: a wall parallel to the edge whose body reaches the edge line and that shares some
 * length with the edge. The wall sharing the most length wins.
 */
export function wallUnderEdge(
  walls: readonly Wall[],
  from: Point,
  to: Point,
): WallUnderEdge | undefined {
  const candidates = walls.flatMap((wall) => candidateUnder(wall, from, to) ?? [])
  const best = candidates.reduce<Candidate | undefined>(
    (leader, next) => (leader === undefined || next.overlap > leader.overlap ? next : leader),
    undefined,
  )
  if (best === undefined) return undefined
  const outward = leftNormal(to, from)
  const bestPath = wallPath(best.wall)
  const leftSide = dot(leftNormal(pathStart(bestPath), pathEnd(bestPath)), outward) > 0
  return {
    wallId: best.wall.id,
    thickness: best.thickness,
    centerOffset: best.centerOffset,
    exteriorSide: leftSide ? 'left' : 'right',
  }
}

/**
 * The ends of the center lines of the walls under an edge: of the wall that `wallUnderEdge` gives,
 * and of each wall in line with it, since one side can be drawn as several walls. Empty where there
 * is no wall.
 */
export function endsOfWallsUnder(walls: readonly Wall[], from: Point, to: Point): readonly Point[] {
  const under = wallUnderEdge(walls, from, to)
  if (under === undefined) return []
  return walls
    .flatMap((wall) => candidateUnder(wall, from, to) ?? [])
    .filter(
      ({ centerOffset }) => Math.abs(centerOffset - under.centerOffset) <= LENGTH_TOLERANCE_MM,
    )
    .flatMap(({ wall }) => [wall.start, wall.end])
}
