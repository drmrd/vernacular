import { dot, shift, subtract, unit } from '../geometry/vector'
import { standingFaces, type WallFaceGap } from '../geometry/wall-face'
import type { Point, Wall } from '../model/types'
import type { ClearSpan } from './wall-cover-test-support'
import { cutWalls } from './wall-cut'
import type { WallCutInput } from './junction-openings'
import { at, wallOf } from './partition-end-test-support'
import { buildWallGraph } from './wall-graph'

export type Line = readonly [Point, Point]

const TENTHS_PER_MM = 10
const ARM_MM = 3000
const HALF_TURN_DEGREES = 180

/** Walls of one length that leave the origin, `degrees` counterclockwise from the x axis. */
export function armsOfLength(lengthMm: number) {
  return (id: string, thickness: number, degrees: number): Wall => {
    const angle = (degrees * Math.PI) / HALF_TURN_DEGREES
    const far = at(lengthMm * Math.cos(angle), lengthMm * Math.sin(angle))
    return wallOf(id, [at(0, 0), far], thickness)
  }
}

/** A 3000 mm wall that leaves the origin. */
export const arm = armsOfLength(ARM_MM)

// Adding zero turns a negative zero into zero, which `toEqual` tells apart.
const tenth = (value: number): number => Math.round(value * TENTHS_PER_MM) / TENTHS_PER_MM + 0

const rounded = (lines: readonly Line[]): Line[] =>
  lines.map(
    ([start, end]): Line => [at(tenth(start.x), tenth(start.y)), at(tenth(end.x), tenth(end.y))],
  )

export const line = (start: [number, number], end: [number, number]): Line => [
  at(...start),
  at(...end),
]

/** For each wall, the lines that the cut gives to stroke and the standing faces of its stretches. */
export function cutLines(walls: readonly Wall[], clear: readonly ClearSpan[] = []) {
  const input = cutInputOf(walls, clear)
  const { faceLines, stretches } = cutWalls(input)
  const piecesOf = (wallId: string): number[] =>
    input.graph.edges.flatMap((edge, index) => (edge.wallId === wallId ? [index] : []))
  return Object.fromEntries(
    walls.map(({ id }) => [
      id,
      {
        stroked: rounded(piecesOf(id).flatMap((index) => faceLines[index]!)),
        standing: rounded(
          piecesOf(id).flatMap((index) => stretches[index]!.flatMap(standingFaces)),
        ),
      },
    ]),
  )
}

/** The solid rings of the walls, cut at the clear spans. */
export function solidOf(
  walls: readonly Wall[],
  clear: readonly ClearSpan[] = [],
): readonly Point[][] {
  return cutWalls(cutInputOf(walls, clear)).solid
}

/** The graph of the walls, with the thickness of each edge and the clear spans as its gaps. */
export function cutInputOf(walls: readonly Wall[], clear: readonly ClearSpan[] = []): WallCutInput {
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
  return { graph, thicknessByEdge, gapsByEdge }
}
