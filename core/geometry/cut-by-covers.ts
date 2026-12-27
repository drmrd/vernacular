import type { Point } from '../model/types'
import type { HalfPlane } from './convex-clip'
import { halfPlaneLeftOf, signedDistance } from './convex-clip'
import { nextOf, previousOf } from './convex-loop-rules'
import { expandBounds, planBoundsOf, planBoundsOverlap } from './plan-bounds'
import { meanOfCorners, pointInPolygon } from './polygon'
import { LENGTH_TOLERANCE_MM, snappedPointBetween } from './tolerance'

export type Triangle = readonly [Point, Point, Point]

type ConvexPolygon = readonly Point[]

type Cover = readonly ConvexPolygon[]

export interface CoverCells {
  /** The index of the cover in the input, or undefined for what no cover holds. */
  cover: number | undefined
  triangles: readonly Triangle[]
}

/** A corner of a cell with its signed distance from a line, zero when it lies on the line. */
interface PlacedCorner {
  point: Point
  distance: number
}

function placedCorner(point: Point, line: HalfPlane): PlacedCorner {
  const distance = signedDistance(point, line)
  return { point, distance: Math.abs(distance) <= LENGTH_TOLERANCE_MM ? 0 : distance }
}

/**
 * The pieces of the covers that reach the face. A side cuts along its whole line, so a piece beside
 * the face would cut it too. The choice holds for the whole face: a choice for each triangle would
 * leave a corner of one cell in the middle of a side of the next.
 */
function piecesOnFace(
  triangles: readonly Triangle[],
  covers: readonly Cover[],
): readonly ConvexPolygon[] {
  const face = planBoundsOf(triangles.flat())
  if (face === null) return []
  const inside = expandBounds(face, -LENGTH_TOLERANCE_MM)
  return covers.flat().filter((piece) => {
    const bounds = planBoundsOf(piece)
    return bounds !== null && planBoundsOverlap(inside, bounds)
  })
}

/** The lines along the sides of the polygons, each line once. */
function boundaryLines(polygons: readonly ConvexPolygon[]): HalfPlane[] {
  const lines: HalfPlane[] = []
  for (const polygon of polygons) {
    for (const [index, start] of polygon.entries()) {
      const end = nextOf(polygon, index, start)
      const isKnown = lines.some((line) =>
        [start, end].every((point) => placedCorner(point, line).distance === 0),
      )
      if (!isKnown) lines.push(halfPlaneLeftOf(start, end))
    }
  }
  return lines
}

function comesBefore(a: Point, b: Point): boolean {
  return a.x < b.x || (a.x === b.x && a.y < b.y)
}

/** Where the side crosses the line: the same number from either end, so two cells share the point. */
function crossing(a: PlacedCorner, b: PlacedCorner): Point {
  const [from, to] = comesBefore(a.point, b.point) ? [a, b] : [b, a]
  return snappedPointBetween(from.point, to.point, from.distance / (from.distance - to.distance))
}

/** The corners of the cell, with a new corner wherever a side crosses the line. */
function cornersWithCrossings(cell: readonly Point[], line: HalfPlane): PlacedCorner[] {
  const corners = cell.map((point) => placedCorner(point, line))
  return corners.flatMap((corner, index) => {
    const next = nextOf(corners, index, corner)
    return corner.distance * next.distance < 0
      ? [corner, { point: crossing(corner, next), distance: 0 }]
      : [corner]
  })
}

/**
 * The two parts of a convex cell on the sides of a line, or the cell itself when the line does not
 * pass through it. Where several corners in a row lie on the line, the cut ends at the first of
 * them, so the parts neither overlap nor leave a gap.
 */
function splitAlong(cell: readonly Point[], line: HalfPlane): (readonly Point[])[] {
  const corners = cornersWithCrossings(cell, line)
  const [start, end] = corners.flatMap((corner, index) =>
    corner.distance === 0 && previousOf(corners, index, corner).distance !== 0 ? [index] : [],
  )
  if (start === undefined || end === undefined) return [cell]
  const points = corners.map((corner) => corner.point)
  return [points.slice(start, end + 1), [...points.slice(end), ...points.slice(0, start + 1)]]
}

function coverOf(cell: readonly Point[], covers: readonly Cover[]): number | undefined {
  const center = meanOfCorners(cell)
  const index = covers.findIndex((cover) =>
    cover.some((polygon) => pointInPolygon(center, polygon)),
  )
  return index < 0 ? undefined : index
}

/** The triangles of a convex cell, all from its first corner. */
function fanOf([first, ...others]: readonly Point[]): Triangle[] {
  return others.flatMap((corner, index): Triangle[] => {
    const next = others[index + 1]
    return first && next ? [[first, corner, next]] : []
  })
}

/**
 * The triangles cut along the boundary lines of the covers that reach them. `covers` are topmost
 * first, each a list of convex polygons. A cell belongs to the first cover that holds its center.
 * Each line crosses the whole face, so cells that meet share their corners. A cell is kept however
 * small it is, because a cell left out is a hole.
 */
export function cutTrianglesByCovers(
  triangles: readonly Triangle[],
  covers: readonly Cover[],
): CoverCells[] {
  const lines = boundaryLines(piecesOnFace(triangles, covers))
  const cells = lines.reduce<readonly ConvexPolygon[]>(
    (current, line) => current.flatMap((cell) => splitAlong(cell, line)),
    triangles,
  )
  const trianglesByCover = new Map<number | undefined, Triangle[]>()
  for (const cell of cells) {
    const cover = coverOf(cell, covers)
    trianglesByCover.set(cover, [...(trianglesByCover.get(cover) ?? []), ...fanOf(cell)])
  }
  return [...trianglesByCover].map(([cover, cut]) => ({ cover, triangles: cut }))
}
