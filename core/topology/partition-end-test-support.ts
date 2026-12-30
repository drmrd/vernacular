import { rotatePoint } from '../geometry/point'
import { createWall } from '../model/factories'
import type { Point, Wall } from '../model/types'
import { junctionFills } from './junction-fill'
import { isPointFootprint, wallFootprints, type WallFootprint } from './wall-footprint'
import { buildWallGraph } from './wall-graph'

export const THROUGH_MM = 300
export const PARTITION_MM = 114
/** The through wall runs from minus this to this on the x axis. */
export const THROUGH_WALL_END_MM = 4000

const ORIGIN: Point = { x: 0, y: 0 }
const KEY_STEPS_PER_MM = 1000
const HALF_TURN_DEGREES = 180
const END_X = THROUGH_WALL_END_MM
const FACE_Y = THROUGH_MM / 2
const HALF = PARTITION_MM / 2
const SOUTH_END_Y = -3000

export const at = (x: number, y: number): Point => ({ x, y })

export function wallOf(id: string, [start, end]: [Point, Point], thickness = PARTITION_MM): Wall {
  return createWall(start, end, { id, thickness })
}

/** The straight 300 mm wall on the x axis, so its faces lie at y = -150 and y = 150. */
export const throughWall = (): Wall => wallOf('through', [at(-END_X, 0), at(END_X, 0)], THROUGH_MM)

/** The through wall and a partition that comes from the south and ends at `end`. */
export const partitionEndingAt = (end: Point, start = at(0, SOUTH_END_Y)): Wall[] => [
  throughWall(),
  wallOf('partition', [start, end]),
]

/** `walls` and `points` turned about the origin by `degrees`. */
export function turned(degrees: number) {
  const point = (p: Point) => rotatePoint(p, ORIGIN, (degrees * Math.PI) / HALF_TURN_DEGREES)
  return {
    walls: (walls: readonly Wall[]): Wall[] =>
      walls.map((wall) => ({ ...wall, start: point(wall.start), end: point(wall.end) })),
    shapes: (shapes: readonly Point[][]): Point[][] => shapes.map((shape) => shape.map(point)),
  }
}

export function deriveDrawing(walls: readonly Wall[]) {
  const graph = buildWallGraph(walls)
  const thicknesses = graph.edges.map(
    (edge) => walls.find((each) => each.id === edge.wallId)?.thickness ?? 0,
  )
  return {
    graph,
    thicknesses,
    footprints: wallFootprints(graph, thicknesses),
    fills: junctionFills(graph, thicknesses),
  }
}

export const outlineOf = ({ aPlus, bPlus, bMinus, aMinus }: WallFootprint): Point[] => [
  aPlus,
  bPlus,
  bMinus,
  aMinus,
]

/** What the walls draw as rings: every footprint that is not a point, and every fill. */
export function drawnRings(walls: readonly Wall[]) {
  const { footprints, fills } = deriveDrawing(walls)
  return [
    ...footprints.filter((footprint) => !isPointFootprint(footprint)).map(outlineOf),
    ...fills.map((fill) => fill.polygon),
  ]
}

const rounded = (value: number): number => Math.round(value * KEY_STEPS_PER_MM) / KEY_STEPS_PER_MM

const cornerKeys = (shape: readonly Point[]): string[] => [
  ...new Set(shape.map(({ x, y }) => `(${rounded(x)}, ${rounded(y)})`)),
]

/** Each shape as its sorted corners, the shapes sorted, so that no order or direction counts. */
const shapeKeys = (shapes: readonly (readonly Point[])[]): string[] =>
  shapes.map((shape) => cornerKeys(shape).sort().join(' ')).sort()

/** What is drawn: the pieces with more than one corner, the fills, and the pieces of one point. */
export function drawingOf(walls: readonly Wall[]) {
  const { footprints, fills } = deriveDrawing(walls)
  const outlines = footprints.map(outlineOf)
  const pieces = outlines.filter((outline) => cornerKeys(outline).length > 1)
  return {
    pieces: shapeKeys(pieces),
    fills: shapeKeys(fills.map((fill) => fill.polygon)),
    points: outlines.length - pieces.length,
  }
}

export interface ExpectedDrawing {
  readonly pieces: readonly Point[][]
  readonly fills: readonly Point[][]
  readonly points: number
}

export const drawingKeys = ({ pieces, fills, points }: ExpectedDrawing) => ({
  pieces: shapeKeys(pieces),
  fills: shapeKeys(fills),
  points,
})

/** The piece of the through wall from its west end up to the two given junction corners. */
export const westPiece = (near: Point, far: Point): Point[] => [
  at(-END_X, -FACE_Y),
  at(-END_X, FACE_Y),
  near,
  far,
]

export const eastPiece = (near: Point, far: Point): Point[] => [
  at(END_X, -FACE_Y),
  at(END_X, FACE_Y),
  near,
  far,
]

/** A partition piece of `thickness` mm between two values of y, its middle on `x`. */
export function northSouthPiece(
  [fromY, toY]: [number, number],
  { x = 0, thickness = PARTITION_MM } = {},
): Point[] {
  const half = thickness / 2
  return [at(x - half, fromY), at(x + half, fromY), at(x - half, toY), at(x + half, toY)]
}

/** What a partition from the south that ends on the center line draws. */
export const TEE_DRAWING: ExpectedDrawing = {
  pieces: [
    westPiece(at(-HALF, -FACE_Y), at(0, FACE_Y)),
    eastPiece(at(HALF, -FACE_Y), at(0, FACE_Y)),
    northSouthPiece([SOUTH_END_Y, -FACE_Y]),
  ],
  fills: [[at(-HALF, -FACE_Y), at(HALF, -FACE_Y), at(0, FACE_Y)]],
  points: 0,
}
