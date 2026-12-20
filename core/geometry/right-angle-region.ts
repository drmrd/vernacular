import type { Point } from '../model/types'
import { clipToHalfPlanes, insideHalfPlanes } from './convex-clip'
import { maximalRectangles } from './maximal-rectangles'
import { distance, translatePoint, withoutNegativeZero } from './point'
import { hitNearPolygon } from './plan-hit'
import { pointInPolygon, polygonArea } from './polygon'
import {
  gridThrough,
  isRightAngled,
  lineAt,
  longestSideAngle,
  markedCells,
  polygonSides,
  turnedAboutOrigin,
} from './right-angle-grid'
import { LENGTH_TOLERANCE_MM } from './tolerance'

export type RightAngleRegion =
  | { outline: Point[] }
  | { fault: 'empty' | 'several-pieces' | 'ring' | 'not-square' }

type Side = readonly [Point, Point]

/** A side of a marked cell with no marked cell beyond it, from one grid line crossing to the next. */
interface BoundarySide {
  readonly cell: Point
  readonly from: Point
  readonly to: Point
}

/** The sides of a cell, counterclockwise, as steps from the cell to a corner and to its neighbor. */
const CELL_SIDES = [
  { start: { x: 0, y: 0 }, end: { x: 1, y: 0 }, beyond: { x: 0, y: -1 } },
  { start: { x: 1, y: 0 }, end: { x: 1, y: 1 }, beyond: { x: 1, y: 0 } },
  { start: { x: 1, y: 1 }, end: { x: 0, y: 1 }, beyond: { x: 0, y: 1 } },
  { start: { x: 0, y: 1 }, end: { x: 0, y: 0 }, beyond: { x: -1, y: 0 } },
] as const

function boundarySides(marked: readonly (readonly boolean[])[]): BoundarySide[] {
  return marked.flatMap((column, x) =>
    column.flatMap((isMarked, y) => {
      if (!isMarked) return []
      const cell = { x, y }
      return CELL_SIDES.filter(({ beyond }) => marked[x + beyond.x]?.[y + beyond.y] !== true).map(
        ({ start, end }) => ({
          cell,
          from: translatePoint(cell, start),
          to: translatePoint(cell, end),
        }),
      )
    }),
  )
}

function isSameCrossing(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

/** The side that goes on from the end of `side`. Where two cells meet at a corner only, it stays on its cell. */
function sideAfter(side: BoundarySide, sides: readonly BoundarySide[]): BoundarySide | undefined {
  const following = sides.filter((other) => isSameCrossing(other.from, side.to))
  return following.find((other) => other.cell === side.cell) ?? following[0]
}

/** The closed boundaries of the marked cells: counterclockwise around a piece, clockwise around a hole. */
function boundaryLoops(sides: readonly BoundarySide[]): BoundarySide[][] {
  const left = new Set(sides)
  return sides.flatMap((first) => {
    const loop: BoundarySide[] = []
    let side: BoundarySide | undefined = first
    while (side !== undefined && left.delete(side)) {
      loop.push(side)
      side = sideAfter(side, sides)
    }
    return loop.length > 0 ? [loop] : []
  })
}

/** The crossings where the loop turns, so none of them lies on a straight line. */
function turnsOf(loop: readonly BoundarySide[]): Point[] {
  return loop.flatMap((side, index) => {
    const before = loop.at(index - 1) ?? side
    const goesOn = (side.from.x === side.to.x) === (before.from.x === before.to.x)
    return goesOn ? [] : [side.from]
  })
}

/** The parts of the cut polygons inside the rectangles that make up the region. */
function partsInside(
  include: readonly (readonly Point[])[],
  exclude: readonly (readonly Point[])[],
  tolerance: number,
): Point[][] {
  return maximalRectangles(include, tolerance).flatMap((rectangle) => {
    const inside = insideHalfPlanes(rectangle)
    return exclude.map((cut) => clipToHalfPlanes(cut, inside)).filter((part) => part.length > 0)
  })
}

/** The one boundary loop of the marked cells, counterclockwise, or why there is not just one. */
function singleLoop(
  marked: readonly (readonly boolean[])[],
): { crossings: Point[] } | { fault: 'empty' | 'several-pieces' | 'ring' } {
  const loops = boundaryLoops(boundarySides(marked)).map(turnsOf)
  const pieces = loops.filter((loop) => polygonArea(loop) > 0)
  const [crossings] = pieces
  if (crossings === undefined) return { fault: 'empty' }
  if (pieces.length > 1) return { fault: 'several-pieces' }
  return loops.length > 1 ? { fault: 'ring' } : { crossings }
}

function slantedSides(parts: readonly (readonly Point[])[], tolerance: number): Side[] {
  return parts.flatMap(polygonSides).filter((side) => !isRightAngled([side], tolerance))
}

/**
 * Whether another side runs back along this one, as on the wall between two rooms. Such a side does
 * not show on the outline of the two together.
 */
function isShared([from, to]: Side, sides: readonly Side[], tolerance: number): boolean {
  return sides.some(
    ([otherFrom, otherTo]) =>
      distance(from, otherTo) <= tolerance && distance(to, otherFrom) <= tolerance,
  )
}

/**
 * The counterclockwise outline of the union of `include` less the union of `exclude`, with no corner
 * on a straight line, or why there is no such outline. The frame is that of the longest side of
 * `include`. Only the part of a cut inside `include` counts, so it may be slanted elsewhere. Grid
 * lines within the tolerance of each other are one, so no strip thinner than that is left.
 */
export function rightAngleRegionOutline(
  include: readonly (readonly Point[])[],
  exclude: readonly (readonly Point[])[],
  tolerance: number,
): RightAngleRegion {
  const angle = longestSideAngle(include, tolerance)
  const region = turnedAboutOrigin(include, -angle)
  const cuts = turnedAboutOrigin(partsInside(include, exclude, tolerance), -angle)
  const slants = slantedSides(cuts, tolerance)
  const isSquare =
    isRightAngled(region, tolerance) && slants.every((side) => isShared(side, slants, tolerance))
  if (!isSquare) return { fault: 'not-square' }
  const isKept = (middle: Point): boolean =>
    region.some((shape) => pointInPolygon(middle, shape)) &&
    !cuts.some((cut) => hitNearPolygon(middle, cut, LENGTH_TOLERANCE_MM) !== null)
  const grid = gridThrough([...region, ...cuts], tolerance)
  const loop = singleLoop(markedCells(grid, isKept))
  if ('fault' in loop) return loop
  const corners = loop.crossings.map(({ x, y }) => ({
    x: lineAt(grid.xs, x),
    y: lineAt(grid.ys, y),
  }))
  return { outline: turnedAboutOrigin([corners], angle).flat().map(withoutNegativeZero) }
}
