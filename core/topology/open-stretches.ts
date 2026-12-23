import { pathLength, pointAlong, wallPath } from '../geometry/wall-path'
import type { Wall } from '../model/types'

/** A stretch of a wall with no wall in it, in millimeters from the start of the wall. */
export interface OpenStretch {
  readonly from: number
  readonly to: number
  /** Millimeters from the floor to the underside of the head. Absent means open to the ceiling. */
  readonly headHeight?: number
}

/** A wall as the wall graph reads it. */
export interface GraphWall extends Wall {
  readonly openStretches?: readonly OpenStretch[] | undefined
}

/** The pieces of a wall beside its open stretches, from its start. Each keeps the id of the wall. */
export function standingPieces(wall: GraphWall): GraphWall[] {
  const { openStretches = [] } = wall
  if (openStretches.length === 0) return [wall]
  const path = wallPath(wall)
  const length = pathLength(path)
  const pieces: GraphWall[] = []
  let start = wall.start
  let reached = 0
  for (const { from, to } of [...openStretches].sort((first, second) => first.from - second.from)) {
    if (from > reached) pieces.push({ ...wall, start, end: pointAlong(path, from) })
    reached = Math.max(reached, to)
    start = pointAlong(path, reached)
  }
  if (reached < length) pieces.push({ ...wall, start })
  return pieces
}
