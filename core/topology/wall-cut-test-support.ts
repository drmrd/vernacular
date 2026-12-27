import { dot, shift, subtract, unit } from '../geometry/vector'
import type { WallFaceGap } from '../geometry/wall-face'
import type { Point, Wall } from '../model/types'
import type { ClearSpan } from './wall-cover-test-support'
import { cutWalls } from './wall-cut'
import { buildWallGraph } from './wall-graph'

/** The solid rings of the walls, cut at the clear spans, and the graph they come from. */
export function solidOf(
  walls: readonly Wall[],
  clear: readonly ClearSpan[] = [],
): readonly Point[][] {
  const graph = buildWallGraph(walls)
  const thicknessByEdge = graph.edges.map(
    (edge) => walls.find((wall) => wall.id === edge.wallId)!.thickness,
  )
  const gapsByEdge = graph.edges.map((edge): WallFaceGap[] => {
    const start = graph.vertices[edge.a]!
    const along = unit(subtract(graph.vertices[edge.b]!, start))
    return clear
      .filter(({ wall }) => wall.id === edge.wallId)
      .map(({ wall, from, to }) => {
        const axis = unit(subtract(wall.end, wall.start))
        const alongEdge = (distance: number) =>
          dot(subtract(shift(wall.start, axis, distance), start), along)
        return { from: alongEdge(from), to: alongEdge(to) }
      })
  })
  return cutWalls({ graph, thicknessByEdge, gapsByEdge }).solid
}
