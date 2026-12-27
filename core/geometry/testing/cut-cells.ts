import type { Point } from '../../model/types'
import type { CoverCells, Triangle } from '../cut-by-covers'
import { distance } from '../point'
import { polygonArea } from '../polygon'
import { distanceToSegment } from '../segment'
import { LENGTH_TOLERANCE_MM } from '../tolerance'

export type Edge = readonly [Point, Point]

export function trianglesOf(cells: readonly CoverCells[], cover: number | undefined): Triangle[] {
  return cells.filter((group) => group.cover === cover).flatMap((group) => [...group.triangles])
}

export function allTriangles(cells: readonly CoverCells[]): Triangle[] {
  return cells.flatMap((group) => [...group.triangles])
}

export function areaOf(triangles: readonly Triangle[]): number {
  return triangles.reduce((sum, triangle) => sum + Math.abs(polygonArea(triangle)), 0)
}

/** 1 for counterclockwise and -1 for clockwise, each once; 0 stands for a triangle with no area. */
export function windingsOf(triangles: readonly Triangle[]): number[] {
  return [...new Set(triangles.map((triangle) => Math.sign(polygonArea(triangle))))]
}

export function edgesOf(triangles: readonly Triangle[]): Edge[] {
  return triangles.flatMap(([a, b, c]): Edge[] => [
    [a, b],
    [b, c],
    [c, a],
  ])
}

/** Every corner of the triangles, once for each pair of coordinates that differs in any bit. */
export function verticesOf(triangles: readonly Triangle[]): Point[] {
  return [...new Map(triangles.flat().map((point) => [`${point.x},${point.y}`, point])).values()]
}

/** The corners of `result` that are no corner of `input`, bit for bit. */
export function addedVertices(input: readonly Triangle[], result: readonly Triangle[]): Point[] {
  const before = new Set(verticesOf(input).map((point) => `${point.x},${point.y}`))
  return verticesOf(result).filter((point) => !before.has(`${point.x},${point.y}`))
}

/** The corners that lie on a side of a triangle without being one of its two ends. */
export function tJoints(triangles: readonly Triangle[]): { vertex: Point; edge: Edge }[] {
  const edges = edgesOf(triangles)
  return verticesOf(triangles).flatMap((vertex) =>
    edges
      .filter(
        ([from, to]) =>
          distanceToSegment(vertex, from, to) <= LENGTH_TOLERANCE_MM &&
          distance(vertex, from) > LENGTH_TOLERANCE_MM &&
          distance(vertex, to) > LENGTH_TOLERANCE_MM,
      )
      .map((edge) => ({ vertex, edge })),
  )
}

/** Pairs of corners within `reach` of each other that are not the same point bit for bit. */
export function nearTwins(
  triangles: readonly Triangle[],
  reach = LENGTH_TOLERANCE_MM,
): [Point, Point][] {
  const vertices = verticesOf(triangles)
  return vertices.flatMap((first, index) =>
    vertices
      .slice(index + 1)
      .filter((second) => distance(first, second) <= reach)
      .map((second): [Point, Point] => [first, second]),
  )
}
