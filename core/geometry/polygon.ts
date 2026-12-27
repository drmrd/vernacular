import type { Point } from '../model/types'
import { endReachesPastThinnerWall, MITER_LIMIT } from '../topology/wall-footprint'
import { distance } from './point'
import type { PlanEdge } from './ring-edges'
import { lineIntersection } from './segment'
import {
  DEGENERATE_SQUARED_LENGTH_MM2,
  isDegenerateFace,
  pointsCoincide,
  snapPointToDerivedGrid,
} from './tolerance'
import { crossProduct, dot, negate, shift, subtract, unit } from './vector'

/** Fewer vertices than this cannot bound an area, so they pass through unchanged. */
const MINIMUM_POLYGON_VERTICES = 3

/** The centroid of a triangle is the sum of its corners divided by this. */
const TRIANGLE_CORNERS = 3

/** An infinite line expressed as a point on it and a (non-unit) direction. */
interface Line {
  point: Point
  dir: Point
}

/** An edge's line after it moved `offset` along the inward normal. */
interface ShiftedLine extends Line {
  offset: number
}

/**
 * Signed area of a polygon by the shoelace formula, in squared millimeters.
 * Positive for counter-clockwise winding, negative for clockwise.
 */
export function polygonArea(points: readonly Point[]): number {
  if (points.length === 0) return 0
  let sum = 0
  for (const [index, current] of points.entries()) {
    // points is non-empty (guarded above), so the wrap-around index is always
    // in bounds; the ?? only satisfies noUncheckedIndexedAccess and never runs.
    const next = points[(index + 1) % points.length] ?? current
    sum += current.x * next.y - next.x * current.y
  }
  return sum / 2
}

/** Length of the closed boundary of a polygon, in millimeters. */
export function polygonPerimeter(points: readonly Point[]): number {
  return points.reduce(
    (sum, current, index) =>
      sum + distance(current, points[(index + 1) % points.length] ?? current),
    0,
  )
}

/** Whether the points bound no usable area: fewer than three, or a mean width below the length tolerance. */
export function isDegeneratePolygon(points: readonly Point[]): boolean {
  return (
    points.length < MINIMUM_POLYGON_VERTICES ||
    isDegenerateFace(Math.abs(polygonArea(points)), polygonPerimeter(points))
  )
}

/** Arithmetic mean of the polygon vertices; the empty polygon yields the origin. */
export function meanOfCorners(polygon: readonly Point[]): Point {
  if (polygon.length === 0) {
    return { x: 0, y: 0 }
  }
  const sum = polygon.reduce((acc, point) => ({ x: acc.x + point.x, y: acc.y + point.y }), {
    x: 0,
    y: 0,
  })
  return { x: sum.x / polygon.length, y: sum.y / polygon.length }
}

/**
 * Centroid of the area of a polygon of either winding; one that bounds no usable area yields the
 * mean of its corners. The sums run relative to the first corner and divide once at the end, so
 * whole coordinates far from the origin lose no precision.
 */
export function polygonCentroid(polygon: readonly Point[]): Point {
  const origin = polygon[0]
  if (origin === undefined || isDegeneratePolygon(polygon)) return meanOfCorners(polygon)
  const corners = polygon.map((corner) => subtract(corner, origin))
  let doubleArea = 0
  let momentX = 0
  let momentY = 0
  for (const [index, current] of corners.entries()) {
    const next = corners[(index + 1) % corners.length] ?? current
    const doubleTriangleArea = crossProduct(current, next)
    doubleArea += doubleTriangleArea
    momentX += doubleTriangleArea * (current.x + next.x)
    momentY += doubleTriangleArea * (current.y + next.y)
  }
  const divisor = TRIANGLE_CORNERS * doubleArea
  return { x: origin.x + momentX / divisor, y: origin.y + momentY / divisor }
}

/** True when `point` lies on the segment from `a` to `b` (collinear and within the span). */
function pointOnEdge(point: Point, a: Point, b: Point): boolean {
  const cross = (point.x - a.x) * (b.y - a.y) - (point.y - a.y) * (b.x - a.x)
  if (cross !== 0) {
    return false
  }
  const withinX = point.x >= Math.min(a.x, b.x) && point.x <= Math.max(a.x, b.x)
  const withinY = point.y >= Math.min(a.y, b.y) && point.y <= Math.max(a.y, b.y)
  return withinX && withinY
}

/**
 * Even-odd ray-casting test handling convex and non-convex polygons.
 *
 * Boundary rule: a point on an edge or vertex counts as inside. The crossing
 * loop uses a half-open edge convention (`a.y <= point.y < b.y` or its mirror),
 * so vertices are counted exactly once; the explicit on-edge check makes the
 * documented inclusive boundary deterministic rather than incidental.
 */
export function pointInPolygon(point: Point, polygon: readonly Point[]): boolean {
  let inside = false
  for (const [index, current] of polygon.entries()) {
    const previous = polygon[(index + polygon.length - 1) % polygon.length] ?? current
    if (pointOnEdge(point, previous, current)) {
      return true
    }
    const crossesRay = current.y > point.y !== previous.y > point.y
    if (crossesRay) {
      const intersectX =
        ((previous.x - current.x) * (point.y - current.y)) / (previous.y - current.y) + current.x
      if (point.x < intersectX) {
        inside = !inside
      }
    }
  }
  return inside
}

/**
 * Intersection of two infinite lines, or null when their directions are
 * parallel within the angle tolerance, so a short edge still miters.
 */
function intersectLines(lineA: Line, lineB: Line): Point | null {
  return lineIntersection(lineA.point, lineA.dir, lineB.point, lineB.dir)
}

/**
 * The shifted line for edge `index`: the edge direction, and a point on the edge
 * moved inward by `offset` along the inward unit normal. `inwardSign` is +1 for a
 * counter-clockwise polygon (interior to the left of each edge) and -1 otherwise.
 * A zero-length edge falls back to the previous vertex's direction.
 */
function shiftedEdgeLine(
  polygon: Point[],
  edgeOffsets: number[],
  context: { index: number; inwardSign: number },
): ShiftedLine {
  const { index, inwardSign } = context
  const count = polygon.length
  // insetPolygon only calls this with count >= MINIMUM_POLYGON_VERTICES, so the
  // indexed lookups below are always in bounds; the ?? fallbacks exist solely to
  // satisfy noUncheckedIndexedAccess and never run.
  const start = polygon[index] ?? polygon[0]!
  const end = polygon[(index + 1) % count] ?? start
  let dx = end.x - start.x
  let dy = end.y - start.y
  if (dx * dx + dy * dy < DEGENERATE_SQUARED_LENGTH_MM2) {
    const previous = polygon[(index + count - 1) % count] ?? start
    dx = start.x - previous.x
    dy = start.y - previous.y
  }
  // The `|| 1` is a best-effort guard for the second degenerate case: when the
  // edge and its predecessor share an endpoint (two identical adjacent vertices),
  // both fallbacks yield a zero-length direction and `|| 1` avoids dividing by 0.
  const length = Math.hypot(dx, dy) || 1
  const inwardX = (inwardSign * -dy) / length
  const inwardY = (inwardSign * dx) / length
  const offset = edgeOffsets[index] ?? 0
  return {
    point: { x: start.x + offset * inwardX, y: start.y + offset * inwardY },
    dir: { x: dx, y: dy },
    offset,
  }
}

/** The point of `line` closest to `point`. */
function footOnLine(point: Point, line: Line): Point {
  const direction = unit(line.dir)
  return shift(line.point, direction, dot(subtract(point, line.point), direction))
}

/**
 * The two corners on the outer side of a sharp vertex between a thick and a thin wall, where the
 * thin wall ends on the near face of the thick one (ADR-0320, rule 8): the far corner of the square
 * end of the thick wall, and the point where the outer face of the thin wall crosses the line of
 * that end, in the order of the outline. Null on the inner side, beside a side that does not move,
 * and where the miter leaves the thick wall whole.
 */
function aroundThickerEnd(
  vertex: Point,
  previous: ShiftedLine,
  current: ShiftedLine,
): Point[] | null {
  const byOffset = (one: ShiftedLine, other: ShiftedLine): number =>
    Math.abs(one.offset) - Math.abs(other.offset)
  const [thin, thick] = [previous, current].sort(byOffset) as [ShiftedLine, ShiftedLine]
  const cosine = -dot(unit(previous.dir), unit(current.dir))
  const reachesPast = endReachesPastThinnerWall(
    Math.abs(thick.offset),
    Math.abs(thin.offset),
    cosine,
  )
  if (thin.offset === 0 || !reachesPast) return null
  const squareEnd = footOnLine(vertex, thick)
  const endLine = { point: vertex, dir: subtract(squareEnd, vertex) }
  const awayAlongThin = thin === current ? current.dir : negate(previous.dir)
  if (dot(endLine.dir, awayAlongThin) >= 0) return null
  // The thin wall is not square to the thick one here, so its face crosses the line of the end.
  const onEndLine = intersectLines(thin, endLine)!
  return thick === previous ? [squareEnd, onEndLine] : [onEndLine, squareEnd]
}

/**
 * The inset corners at `vertex`: the miter, or a two-point bevel when the edges
 * turn by less than a right angle and the miter is missing or lies farther than
 * `MITER_LIMIT` times the larger offset; bevel points that coincide merge into
 * one corner. Parallel lines that turn further keep the corner on `current`. A sharp vertex
 * between a thick and a thin wall has two corners on its outer side (`aroundThickerEnd`).
 */
function cornersAtVertex(vertex: Point, previous: ShiftedLine, current: ShiftedLine): Point[] {
  const miter = intersectLines(previous, current)
  const turnsForward = dot(previous.dir, current.dir) > 0
  if (!turnsForward) return aroundThickerEnd(vertex, previous, current) ?? [miter ?? current.point]
  const reach = MITER_LIMIT * Math.max(Math.abs(previous.offset), Math.abs(current.offset))
  if (miter !== null && distance(vertex, miter) <= reach) return [miter]
  const foot = footOnLine(vertex, previous)
  return pointsCoincide(foot, current.point) ? [current.point] : [foot, current.point]
}

/**
 * The inset corners at each vertex of `polygon`, in order, snapped so abutting geometry meets on
 * exact coordinates. Every vertex has at least one.
 */
function insetCorners(polygon: Point[], edgeOffsets: number[]): Point[][] {
  const count = polygon.length
  const inwardSign = polygonArea(polygon) >= 0 ? 1 : -1
  const lines = polygon.map((_, index) =>
    shiftedEdgeLine(polygon, edgeOffsets, { index, inwardSign }),
  )
  return lines.map((current, index) => {
    const previous = lines[(index + count - 1) % count]!
    return cornersAtVertex(polygon[index]!, previous, current).map(snapPointToDerivedGrid)
  })
}

/**
 * Each edge `i` (vertex `i` -> vertex `i+1`) is shifted inward by
 * `edgeOffsets[i]`; corners are the intersections of adjacent shifted-edge lines,
 * beveled where a near-straight joint would put one far away (see
 * `cornersAtVertex`), so the result can have more vertices than the input.
 * The winding is normalized via the shoelace sign so a clockwise input insets
 * inward too, with offsets staying aligned to edge indices. Best-effort on
 * self-intersection from over-inset.
 */
export function insetPolygon(polygon: Point[], edgeOffsets: number[]): Point[] {
  if (polygon.length < MINIMUM_POLYGON_VERTICES) return [...polygon]
  return insetCorners(polygon, edgeOffsets).flat()
}

/**
 * Outward mirror of `insetPolygon`: each edge `i` is shifted outward by
 * `edgeOffsets[i]`, tracing for a room the outer wall faces rather than the
 * inner ones. Equivalent to insetting by the negated offsets, so it inherits the
 * same winding normalization and best-effort behavior on degenerate corners.
 */
export function outsetPolygon(polygon: Point[], edgeOffsets: number[]): Point[] {
  return insetPolygon(
    polygon,
    edgeOffsets.map((offset) => -offset),
  )
}

/**
 * The edges of `polygon`, in step with them, where `outsetPolygon` puts them. Each is a side of the
 * outset polygon, which also has a side of its own for each beveled corner.
 */
export function outsetEdges(polygon: Point[], edgeOffsets: number[]): PlanEdge[] {
  const corners = insetCorners(
    polygon,
    edgeOffsets.map((offset) => -offset),
  )
  return corners.map((atStart, index) => {
    const atEnd = corners[(index + 1) % corners.length]!
    return { from: atStart[atStart.length - 1]!, to: atEnd[0]! }
  })
}
