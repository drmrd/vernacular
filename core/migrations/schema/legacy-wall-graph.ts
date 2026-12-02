// Frozen copy, as of commit 8d922cf2, of core/topology/wall-graph.ts. A migration must give the
// same answer forever, so do not update it with the original.
import { distance } from '../../geometry/point'
import { LEGACY_JUNCTION_MERGE_MM } from '../../geometry/tolerance'
import type { Point, Wall } from '../../model/types'
import { pointOnSegment, segmentIntersection } from './legacy-segment'

interface LegacyGraphEdge {
  a: number
  b: number
  wallId: string
}

interface LegacyPlanarGraph {
  vertices: Point[]
  edges: LegacyGraphEdge[]
}

/**
 * The planar graph the old rule built from a set of walls: endpoints within the merge distance
 * are one vertex, and edges split at crossings and at vertices on their interior.
 */
export function legacyWallGraph(walls: readonly Wall[]): LegacyPlanarGraph {
  const vertices: Point[] = []
  const edges: LegacyGraphEdge[] = []

  function vertexIndexFor(point: Point): number {
    for (const [index, vertex] of vertices.entries()) {
      if (distance(vertex, point) <= LEGACY_JUNCTION_MERGE_MM) return index
    }
    vertices.push(point)
    return vertices.length - 1
  }

  for (const wall of walls) {
    if (distance(wall.start, wall.end) <= LEGACY_JUNCTION_MERGE_MM) continue
    const a = vertexIndexFor(wall.start)
    const b = vertexIndexFor(wall.end)
    edges.push({ a, b, wallId: wall.id })
  }

  registerInteriorCrossings(edges, vertices, vertexIndexFor)

  const splitEdges = edges.flatMap((edge) => splitEdgeAtInteriorVertices(edge, vertices))

  return { vertices, edges: splitEdges }
}

function registerInteriorCrossings(
  edges: readonly LegacyGraphEdge[],
  vertices: readonly Point[],
  vertexIndexFor: (point: Point) => number,
): void {
  for (const [firstPosition, first] of edges.entries()) {
    const firstA = vertices[first.a]
    const firstB = vertices[first.b]
    if (firstA === undefined || firstB === undefined) continue

    for (const second of edges.slice(firstPosition + 1)) {
      const secondA = vertices[second.a]
      const secondB = vertices[second.b]
      if (secondA === undefined || secondB === undefined) continue

      const crossing = segmentIntersection(firstA, firstB, secondA, secondB)
      if (crossing !== null) vertexIndexFor(crossing)
    }
  }
}

function splitEdgeAtInteriorVertices(
  edge: LegacyGraphEdge,
  vertices: readonly Point[],
): LegacyGraphEdge[] {
  const a = vertices[edge.a]
  const b = vertices[edge.b]
  if (a === undefined || b === undefined) return [edge]

  const interiorIndices: number[] = []
  for (const [index, vertex] of vertices.entries()) {
    if (index === edge.a || index === edge.b) continue
    if (pointOnSegment(vertex, a, b, LEGACY_JUNCTION_MERGE_MM)) interiorIndices.push(index)
  }

  if (interiorIndices.length === 0) return [edge]

  const ordered = [edge.a, ...interiorIndices, edge.b].sort(
    // The `?? a` fallback is unreachable; it only satisfies noUncheckedIndexedAccess.
    (left, right) =>
      projectionParameter(vertices[left] ?? a, a, b) -
      projectionParameter(vertices[right] ?? a, a, b),
  )

  const subEdges: LegacyGraphEdge[] = []
  for (const [position, from] of ordered.slice(0, -1).entries()) {
    const to = ordered[position + 1]
    if (to === undefined) continue
    subEdges.push({ a: from, b: to, wallId: edge.wallId })
  }
  return subEdges
}

/** Unnormalized position of p along a -> b, used only to order split points. */
function projectionParameter(p: Point, a: Point, b: Point): number {
  return (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)
}
