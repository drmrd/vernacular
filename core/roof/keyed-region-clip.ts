import type { HalfPlane } from '../geometry/convex-clip'
import { isDegeneratePolygon } from '../geometry/polygon'
import {
  LENGTH_TOLERANCE_MM,
  PARALLEL_LINES_SINE_LIMIT,
  snapToDerivedGrid,
} from '../geometry/tolerance'
import { crossProduct, dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { RoofBodyPlane } from './roof-body'

/**
 * What defines a line or a corner of a region: footprint lines and eave planes, each by index, in
 * ascending order. A footprint line has one footprint line, a crease two planes, and a corner the
 * labels of the two lines that meet there, so two corners with the same labels are one roof corner.
 */
export interface Labels {
  footprintLines: readonly number[]
  planes: readonly number[]
}

/** A region corner, with the line of the region edge that leaves it. */
export interface KeyedCorner extends Labels {
  point: Point
  outgoing: Labels
}

/** A line to clip by: what defines it, and the side to keep. */
export interface KeyedCut {
  line: Labels
  halfPlane: HalfPlane
}

/**
 * The lines a roof's regions are cut by, and each corner point solved so far, by its labels.
 * `keyedPoint` fills `pointByKey`. At most one of a roof's planes is level (`roofBodyPlanes`), so
 * no corner is solved from the crease of two level planes, whose zero normal has no direction.
 */
export interface RegionLines {
  footprintLines: readonly HalfPlane[]
  planes: readonly RoofBodyPlane[]
  pointByKey: Map<string, Point>
}

/**
 * The plan points where `plane` is at most as high as `other`. Dividing through by the larger
 * pitch keeps both ratios at most 1, so the line stays finite for any positive pitches; for two
 * planes of one pitch and rise both ratios are exactly 1 and the rise term exactly 0, so the
 * result keeps the bits of the equal-pitch formula. Two level planes have no crease: a zero normal
 * and an offset of their rise difference, which holds every point or none.
 */
export function halfPlaneBelow(plane: RoofBodyPlane, other: RoofBodyPlane): HalfPlane {
  const scale = Math.max(plane.pitch, other.pitch)
  if (scale === 0) return { normal: { x: 0, y: 0 }, offset: plane.rise - other.rise }
  const planeRatio = plane.pitch / scale
  const otherRatio = other.pitch / scale
  return {
    normal: {
      x: otherRatio * other.inward.x - planeRatio * plane.inward.x,
      y: otherRatio * other.inward.y - planeRatio * plane.inward.y,
    },
    offset:
      otherRatio * dot(other.origin, other.inward) -
      planeRatio * dot(plane.origin, plane.inward) -
      (other.rise - plane.rise) / scale,
  }
}

function sortedUnion(first: readonly number[], second: readonly number[]): number[] {
  return [...new Set([...first, ...second])].sort((left, right) => left - right)
}

function joinedLabels(first: Labels, second: Labels): Labels {
  return {
    footprintLines: sortedUnion(first.footprintLines, second.footprintLines),
    planes: sortedUnion(first.planes, second.planes),
  }
}

/** The footprint lines of the labels, then the crease of every pair of their planes. */
function linesThrough(labels: Labels, lines: RegionLines): HalfPlane[] {
  const planes = labels.planes.flatMap((index) => lines.planes[index] ?? [])
  const creases = planes.flatMap((plane, index) =>
    planes.slice(index + 1).map((other) => halfPlaneBelow(plane, other)),
  )
  const footprint = labels.footprintLines.flatMap((index) => lines.footprintLines[index] ?? [])
  return [...footprint, ...creases]
}

/** The sine of the angle between the two lines: one where they cross square, zero if parallel. */
function transversality(first: HalfPlane, second: HalfPlane): number {
  const lengths =
    Math.hypot(first.normal.x, first.normal.y) * Math.hypot(second.normal.x, second.normal.y)
  return Math.abs(crossProduct(first.normal, second.normal)) / lengths
}

function boundaryCrossing(first: HalfPlane, second: HalfPlane): Point {
  const determinant = crossProduct(first.normal, second.normal)
  const x = (first.offset * second.normal.y - second.offset * first.normal.y) / determinant
  const y = (first.normal.x * second.offset - second.normal.x * first.offset) / determinant
  return { x: snapToDerivedGrid(x), y: snapToDerivedGrid(y) }
}

/**
 * Where the lines that define the corner meet. Three planes give three creases through one point;
 * the two that cross most nearly square give it with the least rounding. The labels must name at
 * least two lines that are not parallel: fewer throw, and parallel lines give a point that is not
 * finite or is false. A break at the ridge height gives a turned roof such parallel creases, so
 * `noisyEnds` keeps `clipKeyed` from solving an edge that is parallel to the cut.
 */
function solvedPoint(labels: Labels, lines: RegionLines): Point {
  const through = linesThrough(labels, lines)
  const pairs = through.flatMap((line, index) =>
    through.slice(index + 1).map((other) => ({ line, other, fit: transversality(line, other) })),
  )
  const best = pairs.reduce((chosen, pair) => (pair.fit > chosen.fit ? pair : chosen))
  return boundaryCrossing(best.line, best.other)
}

/** The point where two lines meet, solved once, so every region with that corner shares it. */
export function keyedPoint(labels: Labels, lines: RegionLines): Point {
  const key = `${labels.footprintLines.join()}|${labels.planes.join()}`
  const point = lines.pointByKey.get(key) ?? solvedPoint(labels, lines)
  lines.pointByKey.set(key, point)
  return point
}

/** The corner where `incoming` meets `outgoing`. */
export function keyedCorner(incoming: Labels, outgoing: Labels, lines: RegionLines): KeyedCorner {
  const labels = joinedLabels(incoming, outgoing)
  return { ...labels, point: keyedPoint(labels, lines), outgoing }
}

interface MeasuredCorner {
  corner: KeyedCorner
  distance: number
}

function isOutside(corner: MeasuredCorner): boolean {
  return corner.distance < 0
}

function isInside(corner: MeasuredCorner): boolean {
  return corner.distance > 0
}

/**
 * The distance of each corner to the line, negative outside. A zero normal, the half plane of two
 * level planes, has no length to divide by; every corner then has the one distance of minus the
 * offset, whose sign says whether the half plane holds all of the region or none of it.
 */
function measured(polygon: readonly KeyedCorner[], halfPlane: HalfPlane): MeasuredCorner[] {
  const length = Math.hypot(halfPlane.normal.x, halfPlane.normal.y)
  const normalLength = length === 0 ? 1 : length
  return polygon.map((corner) => ({
    corner,
    distance: (dot(corner.point, halfPlane.normal) - halfPlane.offset) / normalLength,
  }))
}

interface ClipStep {
  cut: KeyedCut
  lines: RegionLines
}

function leavesCut(from: MeasuredCorner, to: MeasuredCorner): boolean {
  return isInside(from) && isOutside(to)
}

function entersCut(from: MeasuredCorner, to: MeasuredCorner): boolean {
  return isOutside(from) && isInside(to)
}

function crossesCut(from: MeasuredCorner, to: MeasuredCorner): boolean {
  return leavesCut(from, to) || entersCut(from, to)
}

/** Whether the edge with these labels runs along the cut's line: the two never meet in one point. */
function isParallelToCut(edge: Labels, { cut, lines }: ClipStep): boolean {
  return linesThrough(edge, lines).some(
    (line) => transversality(line, cut.halfPlane) < PARALLEL_LINES_SINE_LIMIT,
  )
}

/**
 * The ends of a crossing edge whose side of the cut is rounding noise. An edge parallel to the cut
 * crosses it only by noise, so both its ends lie on the cut. When the two are nearly parallel, an
 * end a hair on the wrong side moves the keyed crossing off the edge, before `from` or past `to`;
 * that end lies on the cut.
 */
function noisyEnds(from: MeasuredCorner, to: MeasuredCorner, step: ClipStep): MeasuredCorner[] {
  if (isParallelToCut(from.corner.outgoing, step)) return [from, to]
  const crossing = keyedPoint(joinedLabels(from.corner.outgoing, step.cut.line), step.lines)
  const edge = subtract(to.corner.point, from.corner.point)
  const length = Math.hypot(edge.x, edge.y)
  const along = dot(subtract(crossing, from.corner.point), edge) / length
  return [
    ...(along < -LENGTH_TOLERANCE_MM ? [from] : []),
    ...(along > length + LENGTH_TOLERANCE_MM ? [to] : []),
  ]
}

/** The corners kept at `from`, and where the edge to `to` crosses the cut, if it does. */
function clippedAt(from: MeasuredCorner, to: MeasuredCorner, { cut, lines }: ClipStep) {
  const edge = from.corner.outgoing
  const leavesAlongCut = !isInside(from) && isOutside(to)
  const kept = isOutside(from)
    ? []
    : [leavesAlongCut ? { ...from.corner, outgoing: cut.line } : from.corner]
  if (leavesCut(from, to)) return [...kept, keyedCorner(edge, cut.line, lines)]
  if (entersCut(from, to)) return [keyedCorner(cut.line, edge, lines)]
  return kept
}

/**
 * Clips a convex region to the cut. A corner on the cut's line stays, and the edge it leaves by
 * runs along the line if the next corner is outside; a new corner where an edge crosses the line
 * is keyed by the edge's line and the cut's. The side test is the sign of the distance, except that
 * an end whose side is rounding noise (its crossing lands off the edge, see `noisyEnds`) counts as
 * on the line. Corners a hair apart are joined later, by what defines them, not here.
 */
export function clipKeyed(
  polygon: readonly KeyedCorner[],
  cut: KeyedCut,
  lines: RegionLines,
): KeyedCorner[] {
  const step = { cut, lines }
  const measuredCorners = measured(polygon, cut.halfPlane)
  const noisy = new Set(
    measuredCorners.flatMap((from, index) => {
      const to = measuredCorners[(index + 1) % measuredCorners.length] ?? from
      return crossesCut(from, to) ? noisyEnds(from, to, step) : []
    }),
  )
  const corners = measuredCorners.map((corner) =>
    noisy.has(corner) ? { ...corner, distance: 0 } : corner,
  )
  const clipped = corners.flatMap((from, index) =>
    clippedAt(from, corners[(index + 1) % corners.length] ?? from, step),
  )
  const points = clipped.map((corner) => corner.point)
  return isDegeneratePolygon(points) ? [] : clipped
}
