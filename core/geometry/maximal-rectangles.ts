import type { Point } from '../model/types'
import { pointInPolygon } from './polygon'
import {
  gridThrough,
  isRightAngled,
  lineAt,
  longestSideAngle,
  markedCells,
  turnedAboutOrigin,
} from './right-angle-grid'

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
  const framedPolygons = turnedAboutOrigin(polygons, -angle)
  const framedHoles = turnedAboutOrigin(holes, -angle)
  const shapes = [...framedPolygons, ...framedHoles]
  if (!isRightAngled(shapes, tolerance)) {
    return []
  }
  const { xs, ys } = gridThrough(shapes, tolerance)
  const isCovered = (middle: Point): boolean => {
    const holds = (shape: readonly Point[]): boolean => pointInPolygon(middle, shape)
    return framedPolygons.some(holds) && !framedHoles.some(holds)
  }
  const rectangles = maximalRanges(markedCells({ xs, ys }, isCovered))
    .map((range) => frameRectangle(range, xs, ys))
    .sort(largestFirst)
  return turnedAboutOrigin(
    rectangles.map((rectangle) => rectangle.corners),
    angle,
  )
}
