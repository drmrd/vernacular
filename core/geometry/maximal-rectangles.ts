import type { Point } from '../model/types'
import { distance } from './point'
import { pointInPolygon } from './polygon'
import { ANGLE_TOLERANCE_RAD } from './tolerance'
import { directionAngle, subtract } from './vector'

const ORIGIN: Point = { x: 0, y: 0 }

/** A rectangle of grid cells, given by the indices of its bounding grid lines. */
interface LineRange {
  readonly left: number
  readonly right: number
  readonly bottom: number
  readonly top: number
}

/** A rectangle in the frame of the longest side, with its corners in that frame. */
interface FrameRectangle {
  readonly corners: Point[]
  readonly area: number
}

function polygonSides(polygon: readonly Point[]): [Point, Point][] {
  return polygon.map((from, index) => [from, polygon[(index + 1) % polygon.length] ?? from])
}

/** The direction of the first side within the tolerance of the longest side's length. */
function longestSideAngle(polygons: readonly (readonly Point[])[], tolerance: number): number {
  let longestLength = -Infinity
  let angle = 0
  for (const [from, to] of polygons.flatMap(polygonSides)) {
    const length = distance(from, to)
    if (length > longestLength + tolerance) {
      longestLength = length
      angle = directionAngle(subtract(to, from))
    }
  }
  return angle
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

function isRightAngled(polygons: readonly (readonly Point[])[], tolerance: number): boolean {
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

function lineAt(lines: readonly number[], index: number): number {
  return lines[index] ?? Number.NaN
}

/** The polygons that add area and the holes that take it away, in the frame of the longest side. */
interface FramedShapes {
  readonly polygons: readonly (readonly Point[])[]
  readonly holes: readonly (readonly Point[])[]
}

/** For each column and row of grid cells, whether the middle lies in a polygon and in no hole. */
function markedCells(
  { polygons, holes }: FramedShapes,
  xs: readonly number[],
  ys: readonly number[],
): boolean[][] {
  return xs.slice(1).map((right, column) =>
    ys.slice(1).map((top, row) => {
      const middle = { x: (lineAt(xs, column) + right) / 2, y: (lineAt(ys, row) + top) / 2 }
      return (
        polygons.some((polygon) => pointInPolygon(middle, polygon)) &&
        !holes.some((hole) => pointInPolygon(middle, hole))
      )
    }),
  )
}

/** Counts of marked cells below and left of each grid line crossing, for constant-time range sums. */
type SummedAreaTable = readonly (readonly number[])[]

function summedAreaTable(marked: readonly (readonly boolean[])[]): SummedAreaTable {
  const rowCount = marked[0]?.length ?? 0
  const table: number[][] = [Array.from({ length: rowCount + 1 }, () => 0)]
  marked.forEach((column, columnIndex) => {
    const previous = table[columnIndex] ?? []
    const sums = [0]
    column.forEach((isCellMarked, row) => {
      sums.push((previous[row + 1] ?? 0) + (sums[row] ?? 0) - (previous[row] ?? 0) + +isCellMarked)
    })
    table.push(sums)
  })
  return table
}

function tableAt(table: SummedAreaTable, column: number, row: number): number {
  return table[column]?.[row] ?? 0
}

function isWithinGrid(table: SummedAreaTable, range: LineRange): boolean {
  const columnCount = table.length - 1
  const rowCount = (table[0]?.length ?? 1) - 1
  return range.left >= 0 && range.bottom >= 0 && range.right <= columnCount && range.top <= rowCount
}

function isMarked(table: SummedAreaTable, range: LineRange): boolean {
  if (!isWithinGrid(table, range)) {
    return false
  }
  const markedCount =
    tableAt(table, range.right, range.top) -
    tableAt(table, range.left, range.top) -
    tableAt(table, range.right, range.bottom) +
    tableAt(table, range.left, range.bottom)
  return markedCount === (range.right - range.left) * (range.top - range.bottom)
}

function isMaximal(table: SummedAreaTable, range: LineRange): boolean {
  const extensions: LineRange[] = [
    { ...range, left: range.left - 1 },
    { ...range, right: range.right + 1 },
    { ...range, bottom: range.bottom - 1 },
    { ...range, top: range.top + 1 },
  ]
  return isMarked(table, range) && !extensions.some((extension) => isMarked(table, extension))
}

/** Every pair of grid line indices `[start, end]` with `start < end` around `cellCount` cells. */
function lineSpans(cellCount: number): [number, number][] {
  const spans: [number, number][] = []
  for (let start = 0; start < cellCount; start++) {
    for (let end = start + 1; end <= cellCount; end++) {
      spans.push([start, end])
    }
  }
  return spans
}

function maximalRanges(marked: readonly (readonly boolean[])[]): LineRange[] {
  const table = summedAreaTable(marked)
  const rowSpans = lineSpans(marked[0]?.length ?? 0)
  return lineSpans(marked.length)
    .flatMap(([left, right]) => rowSpans.map(([bottom, top]) => ({ left, right, bottom, top })))
    .filter((range) => isMaximal(table, range))
}

function frameRectangle(
  range: LineRange,
  xs: readonly number[],
  ys: readonly number[],
): FrameRectangle {
  const left = lineAt(xs, range.left)
  const right = lineAt(xs, range.right)
  const bottom = lineAt(ys, range.bottom)
  const top = lineAt(ys, range.top)
  return {
    corners: [
      { x: left, y: bottom },
      { x: right, y: bottom },
      { x: right, y: top },
      { x: left, y: top },
    ],
    area: (right - left) * (top - bottom),
  }
}

function lowestCorner(rectangle: FrameRectangle): Point {
  return rectangle.corners[0] ?? ORIGIN
}

function largestFirst(a: FrameRectangle, b: FrameRectangle): number {
  const lowestA = lowestCorner(a)
  const lowestB = lowestCorner(b)
  return b.area - a.area || lowestA.y - lowestB.y || lowestA.x - lowestB.x
}

/**
 * The maximal rectangles inside the union of the polygons, largest first, or `[]` when a side is
 * neither parallel nor square to the longest side within the tolerance. The holes are left out of
 * the union; their corners add grid lines and their sides must be square too, but only the polygons
 * set the frame.
 */
export function maximalRectangles(
  polygons: readonly (readonly Point[])[],
  tolerance: number,
  holes: readonly (readonly Point[])[] = [],
): Point[][] {
  const angle = longestSideAngle(polygons, tolerance)
  const intoFrame = (shapes: readonly (readonly Point[])[]): Point[][] =>
    shapes.map((shape) => shape.map((point) => rotateAboutOrigin(point, -angle)))
  const framed = { polygons: intoFrame(polygons), holes: intoFrame(holes) }
  const shapes = [...framed.polygons, ...framed.holes]
  if (!isRightAngled(shapes, tolerance)) {
    return []
  }
  const corners = shapes.flat()
  const xs = gridLines(
    corners.map((point) => point.x),
    tolerance,
  )
  const ys = gridLines(
    corners.map((point) => point.y),
    tolerance,
  )
  return maximalRanges(markedCells(framed, xs, ys))
    .map((range) => frameRectangle(range, xs, ys))
    .sort(largestFirst)
    .map((rectangle) => rectangle.corners.map((corner) => rotateAboutOrigin(corner, angle)))
}
