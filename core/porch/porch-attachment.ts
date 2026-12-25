import { nextOf } from '../geometry/convex-loop-rules'
import { JOIN_DISTANCE_MM, LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { projectOntoPath, wallPath, type PathProjection } from '../geometry/wall-path'
import type { PorchEdge } from '../model/porch'
import type { Floor, Point, Wall } from '../model/types'
import { effectiveWallThickness } from '../scene/construction-profile'

function liesOnFace(offset: number, faceOffset: number): boolean {
  return Math.abs(offset - faceOffset) <= JOIN_DISTANCE_MM
}

function overlapsAlong(fromStart: PathProjection, fromEnd: PathProjection): boolean {
  return Math.abs(fromEnd.along - fromStart.along) > LENGTH_TOLERANCE_MM
}

function attachesToWall(start: Point, end: Point, wall: Wall): boolean {
  const path = wallPath(wall)
  const fromStart = projectOntoPath(path, start)
  const fromEnd = projectOntoPath(path, end)
  const halfThickness = effectiveWallThickness(wall) / 2
  const onOneFace = [halfThickness, -halfThickness].some(
    (faceOffset) =>
      liesOnFace(fromStart.offset, faceOffset) && liesOnFace(fromEnd.offset, faceOffset),
  )
  return onOneFace && overlapsAlong(fromStart, fromEnd)
}

/**
 * Marks each edge `attached` when both its ends lie on one face line of a straight wall within
 * the join distance and it overlaps the wall along its length, else `open`.
 */
export function withAttachedEdges(
  edges: readonly Pick<PorchEdge, 'id' | 'start' | 'roofEdge'>[],
  walls: Floor['walls'],
): PorchEdge[] {
  return edges.map((edge, index) => {
    const end = nextOf(edges, index, edge).start
    const attached = walls.some((wall) => attachesToWall(edge.start, end, wall))
    return { ...edge, kind: attached ? 'attached' : 'open' }
  })
}

function withoutRoofEdgeKind({ id, start, kind }: PorchEdge): PorchEdge {
  return { id, start, kind }
}

/**
 * The marked edges, without the roof edge kind of each edge that changed between open and attached.
 * That kind was stored for the other state, such as an eave for an edge that now stands against the
 * house, so the edge takes the default of its new one. An edge that changed also loses its gutter.
 */
export function withDefaultKindsWhereChanged(
  marked: readonly PorchEdge[],
  unmarked: readonly PorchEdge[],
): PorchEdge[] {
  return marked.map((edge, index) =>
    edge.kind === unmarked[index]?.kind ? edge : withoutRoofEdgeKind(edge),
  )
}
