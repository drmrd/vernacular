import type { Point } from '../model/types'
import { distance } from './point'
import { ANGLE_TOLERANCE_RAD } from './tolerance'
import { directionAngle, subtract } from './vector'

export function polygonSides(polygon: readonly Point[]): [Point, Point][] {
  return polygon.map((from, index) => [from, polygon[(index + 1) % polygon.length] ?? from])
}

/** The first side within the tolerance of the longest side's length, as a vector along it. */
export function longestSideVector(
  polygons: readonly (readonly Point[])[],
  tolerance: number,
): Point {
  let longestLength = -Infinity
  let longest: Point = { x: 1, y: 0 }
  for (const [from, to] of polygons.flatMap(polygonSides)) {
    const length = distance(from, to)
    if (length > longestLength + tolerance) {
      longestLength = length
      longest = subtract(to, from)
    }
  }
  return longest
}

/** The angle of the first side within the tolerance of the longest side's length. */
export function longestSideAngle(
  polygons: readonly (readonly Point[])[],
  tolerance: number,
): number {
  return directionAngle(longestSideVector(polygons, tolerance))
}

const QUARTER_TURN_RAD = Math.PI / 2

interface CosineAndSine {
  readonly cos: number
  readonly sin: number
}

const TURNS_IN_CIRCLE = 4

/** The exact cosine and sine of a whole number of quarter turns, negative turns included. */
function quarterTurnCosineAndSine(quarterTurns: number): CosineAndSine {
  switch (((quarterTurns % TURNS_IN_CIRCLE) + TURNS_IN_CIRCLE) % TURNS_IN_CIRCLE) {
    case 1:
      return { cos: 0, sin: 1 }
    case 2:
      return { cos: -1, sin: 0 }
    case 0:
      return { cos: 1, sin: 0 }
    default:
      return { cos: 0, sin: -1 }
  }
}

/** The cosine and sine of an angle; one within the angle tolerance of a quarter turn gets that turn's exact values. */
function cosineAndSine(radians: number): CosineAndSine {
  const quarterTurns = Math.round(radians / QUARTER_TURN_RAD)
  if (Math.abs(radians - quarterTurns * QUARTER_TURN_RAD) < ANGLE_TOLERANCE_RAD) {
    return quarterTurnCosineAndSine(quarterTurns)
  }
  return { cos: Math.cos(radians), sin: Math.sin(radians) }
}

/** Rotates about the origin; any whole number of quarter turns, negative turns included, leaves whole coordinates whole. */
function rotateAboutOrigin(point: Point, radians: number): Point {
  const { cos, sin } = cosineAndSine(radians)
  return { x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos }
}

export function turnedAboutOrigin(
  shapes: readonly (readonly Point[])[],
  radians: number,
): Point[][] {
  return shapes.map((shape) => shape.map((point) => rotateAboutOrigin(point, radians)))
}

export function isRightAngled(polygons: readonly (readonly Point[])[], tolerance: number): boolean {
  return polygons
    .flatMap(polygonSides)
    .every(
      ([from, to]) => Math.abs(to.x - from.x) <= tolerance || Math.abs(to.y - from.y) <= tolerance,
    )
}

/** The distinct values in ascending order, where values within the tolerance of a line join it. */
function gridLines(values: readonly number[], tolerance: number): number[] {
  const lines: number[] = []
  for (const value of [...values].sort((a, b) => a - b)) {
    const last = lines.at(-1)
    if (last === undefined || value - last > tolerance) {
      lines.push(value)
    }
  }
  return lines
}

/** The grid lines through the corners of shapes whose sides run along the axes. */
export interface RightAngleGrid {
  readonly xs: readonly number[]
  readonly ys: readonly number[]
}

export function gridThrough(
  shapes: readonly (readonly Point[])[],
  tolerance: number,
): RightAngleGrid {
  const corners = shapes.flat()
  const linesAlong = (axis: 'x' | 'y'): number[] =>
    gridLines(
      corners.map((point) => point[axis]),
      tolerance,
    )
  return { xs: linesAlong('x'), ys: linesAlong('y') }
}

export function lineAt(lines: readonly number[], index: number): number {
  return lines[index] ?? Number.NaN
}

/** For each column and row of grid cells, whether the region holds the middle of the cell. */
export function markedCells(
  { xs, ys }: RightAngleGrid,
  holds: (middle: Point) => boolean,
): boolean[][] {
  return xs.slice(1).map((right, column) =>
    ys.slice(1).map((top, row) => {
      const middle = { x: (lineAt(xs, column) + right) / 2, y: (lineAt(ys, row) + top) / 2 }
      return holds(middle)
    }),
  )
}
