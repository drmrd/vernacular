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

function asWallUnderEdge(candidate: Candidate, from: Point, to: Point): WallUnderEdge {
  const { wall, thickness, centerOffset } = candidate
  const outward = leftNormal(to, from)
  const path = wallPath(wall)
  const leftSide = dot(leftNormal(pathStart(path), pathEnd(path)), outward) > 0
  return { wallId: wall.id, thickness, centerOffset, exteriorSide: leftSide ? 'left' : 'right' }
}

/** The wall under an edge, with the ends of every wall in line with it. */
export interface WallsUnderEdge {
  wall: WallUnderEdge
  /**
   * The ends of the center lines of the wall and of each wall in line with it, since one side can
   * be drawn as several walls.
   */
  ends: readonly Point[]
}

/**
 * The wall that stands under a roof edge, running from `from` to `to` with the roof's inside on
 * its left, and the ends of the walls in its line. It is a wall parallel to the edge whose body
 * reaches the edge line and that shares some length with the edge. The wall sharing the most length
 * wins. One pass over the walls gives both answers, because every derivation asks for them.
 */
export function wallsUnderEdge(
  walls: readonly Wall[],
  from: Point,
  to: Point,
): WallsUnderEdge | undefined {
  const candidates = walls.flatMap((wall) => candidateUnder(wall, from, to) ?? [])
  const best = candidates.reduce<Candidate | undefined>(
    (leader, next) => (leader === undefined || next.overlap > leader.overlap ? next : leader),
    undefined,
  )
  if (best === undefined) return undefined
  const inLine = candidates.filter(
    ({ centerOffset }) => Math.abs(centerOffset - best.centerOffset) <= LENGTH_TOLERANCE_MM,
  )
  return {
    wall: asWallUnderEdge(best, from, to),
    ends: inLine.flatMap(({ wall }) => [wall.start, wall.end]),
  }
}

/** The wall that `wallsUnderEdge` gives, without the ends. */
export function wallUnderEdge(
  walls: readonly Wall[],
  from: Point,
  to: Point,
): WallUnderEdge | undefined {
  return wallsUnderEdge(walls, from, to)?.wall
}
