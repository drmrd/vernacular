import { nextOf } from '../geometry/convex-loop-rules'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { projectOntoPath, wallPath } from '../geometry/wall-path'
import type { PorchEdge } from '../model/porch'
import type { Floor, Point, Wall } from '../model/types'
import { effectiveWallThickness } from '../scene/construction-profile'

function liesOnFace(offset: number, faceOffset: number): boolean {
  return Math.abs(offset - faceOffset) <= JOIN_DISTANCE_MM
}

function liesOnWallFace(start: Point, end: Point, wall: Wall): boolean {
  const path = wallPath(wall)
  const fromStart = projectOntoPath(path, start)
  const fromEnd = projectOntoPath(path, end)
  const halfThickness = effectiveWallThickness(wall) / 2
  const onOneFace = [halfThickness, -halfThickness].some(
    (faceOffset) =>
      liesOnFace(fromStart.offset, faceOffset) && liesOnFace(fromEnd.offset, faceOffset),
  )
  return onOneFace && Math.abs(fromEnd.along - fromStart.along) > LENGTH_TOLERANCE_MM
}

/** Marks each edge `attached` when it lies on a face line of a straight wall, else `open`. */
export function withAttachedEdges(
  edges: readonly Pick<PorchEdge, 'id' | 'start' | 'roofEdge'>[],
  walls: Floor['walls'],
): PorchEdge[] {
  return edges.map((edge, index) => {
    const end = nextOf(edges, index, edge).start
    const attached = walls.some((wall) => liesOnWallFace(edge.start, end, wall))
    return { ...edge, kind: attached ? 'attached' : 'open' }
  })
}
