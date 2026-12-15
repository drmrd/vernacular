import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { convexHull, withoutCornersOnSides } from '../geometry/convex-hull'
import { maximalRectangles } from '../geometry/maximal-rectangles'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, leftPerp, subtract, unit } from '../geometry/vector'
import { createRoof } from './create-roof'
import { acceptedRoof } from './roof-rules'

/**
 * The shortest side a story outline may have for "Cover this story" to roof it with one body for
 * each rectangle: a design limit, since a shorter side makes a sliver of a roof body.
 */
export const MINIMUM_COVER_STORY_SIDE_MM = 300

export interface RoofStartingValues {
  pitch: number
  overhang: number
}

interface Side {
  start: Point
  end: Point
}

function sidesOf(polygon: readonly Point[]): Side[] {
  return polygon.map((start, index) => ({
    start,
    end: polygon[(index + 1) % polygon.length] ?? start,
  }))
}

function liesOnLine(side: Side, origin: Point, direction: Point): boolean {
  return [side.start, side.end].every(
    (point) => Math.abs(crossProduct(direction, subtract(point, origin))) <= OUTLINE_TOLERANCE_MM,
  )
}

/**
 * Whether the room sides that lie on a hull side's line cover the side from end to end, gaps within
 * the tolerance. The hull keeps corners just off a side, so walls out of line within the tolerance
 * still lie on it.
 */
function isCovered(hullSide: Side, roomSides: readonly Side[]): boolean {
  const direction = unit(subtract(hullSide.end, hullSide.start))
  const length = distance(hullSide.start, hullSide.end)
  const spans = roomSides
    .filter((side) => liesOnLine(side, hullSide.start, direction))
    .map((side) => {
      const clamp = (value: number) => Math.min(Math.max(value, 0), length)
      const a = clamp(dot(subtract(side.start, hullSide.start), direction))
      const b = clamp(dot(subtract(side.end, hullSide.start), direction))
      return { from: Math.min(a, b), to: Math.max(a, b) }
    })
    .sort((a, b) => a.from - b.from)
  const reached = spans.reduce(
    (covered, span) =>
      span.from <= covered + OUTLINE_TOLERANCE_MM ? Math.max(covered, span.to) : covered,
    0,
  )
  return reached >= length - OUTLINE_TOLERANCE_MM
}

interface Span {
  readonly from: number
  readonly to: number
}

type Axis = 'along' | 'across'

const OTHER_AXIS: Record<Axis, Axis> = { along: 'across', across: 'along' }

/** A rectangle as its extent along the two axes of the rectangles' shared frame. */
type FrameBox = Record<Axis, Span>

/** A side of a frame box: the line where the fixed axis is `at`, facing the low or high end. */
interface BoxSide {
  readonly fixed: Axis
  readonly facesHigh: boolean
  readonly at: number
  readonly span: Span
}

function spanOf(values: readonly number[]): Span {
  return { from: Math.min(...values), to: Math.max(...values) }
}

function frameBoxes(rectangles: readonly (readonly Point[])[]): FrameBox[] {
  const [corner, nextCorner] = rectangles[0] ?? []
  if (!corner || !nextCorner) return []
  const along = unit(subtract(nextCorner, corner))
  const across = leftPerp(along)
  return rectangles.map((corners) => ({
    along: spanOf(corners.map((corner) => dot(corner, along))),
    across: spanOf(corners.map((corner) => dot(corner, across))),
  }))
}

function overlapLength(a: Span, b: Span): number {
  return Math.min(a.to, b.to) - Math.max(a.from, b.from)
}

function overlap(a: FrameBox, b: FrameBox): boolean {
  return (
    overlapLength(a.along, b.along) > LENGTH_TOLERANCE_MM &&
    overlapLength(a.across, b.across) > LENGTH_TOLERANCE_MM
  )
}

/** Whether the boxes form one group, where two boxes join when they overlap with some area. */
function isOneGroup(boxes: readonly FrameBox[]): boolean {
  const reached = new Set(boxes.slice(0, 1))
  const queue = [...reached]
  for (const box of queue) {
    for (const other of boxes) {
      if (!reached.has(other) && overlap(box, other)) {
        reached.add(other)
        queue.push(other)
      }
    }
  }
  return reached.size === boxes.length
}

function boxSides(box: FrameBox): BoxSide[] {
  return (['along', 'across'] as const).flatMap((fixed) => [
    { fixed, facesHigh: false, at: box[fixed].from, span: box[OTHER_AXIS[fixed]] },
    { fixed, facesHigh: true, at: box[fixed].to, span: box[OTHER_AXIS[fixed]] },
  ])
}

function withoutSpan(piece: Span, cut: Span): Span[] {
  return [
    { from: piece.from, to: Math.min(piece.to, cut.from) },
    { from: Math.max(piece.from, cut.to), to: piece.to },
  ].filter((rest) => rest.to - rest.from > LENGTH_TOLERANCE_MM)
}

/** The pieces of a box side that no box crosses, so that lie on the boundary of the union. */
function boundaryPieces(side: BoxSide, boxes: readonly FrameBox[]): Span[] {
  return boxes
    .filter(
      (box) =>
        box[side.fixed].from < side.at - LENGTH_TOLERANCE_MM &&
        box[side.fixed].to > side.at + LENGTH_TOLERANCE_MM,
    )
    .map((box) => box[OTHER_AXIS[side.fixed]])
    .reduce<Span[]>(
      (pieces, cut) => pieces.flatMap((piece) => withoutSpan(piece, cut)),
      [side.span],
    )
}

function mergedLengths(pieces: readonly Span[]): number[] {
  const merged: Span[] = []
  for (const piece of [...pieces].sort((a, b) => a.from - b.from)) {
    const last = merged.at(-1)
    if (last && piece.from <= last.to + LENGTH_TOLERANCE_MM) {
      merged[merged.length - 1] = { from: last.from, to: Math.max(last.to, piece.to) }
    } else {
      merged.push(piece)
    }
  }
  return merged.map((span) => span.to - span.from)
}

/** The lengths of the sides of the boundary of the boxes' union, courtyard sides included. */
function boundarySideLengths(boxes: readonly FrameBox[]): number[] {
  const lines: { side: BoxSide; pieces: Span[] }[] = []
  for (const side of boxes.flatMap(boxSides)) {
    const line = lines.find(
      ({ side: other }) =>
        other.fixed === side.fixed &&
        other.facesHigh === side.facesHigh &&
        Math.abs(other.at - side.at) <= LENGTH_TOLERANCE_MM,
    )
    const pieces = boundaryPieces(side, boxes)
    if (line) {
      line.pieces.push(...pieces)
    } else {
      lines.push({ side, pieces })
    }
  }
  return lines.flatMap((line) => mergedLengths(line.pieces))
}

/**
 * One roof body for each maximal rectangle of a right-angle story, or none unless the rectangles
 * form one outline whose sides are all at least the minimum long and the roof rules accept every
 * body.
 */
function rightAngleRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const rectangles = maximalRectangles(outerPolygons, OUTLINE_TOLERANCE_MM)
  const boxes = frameBoxes(rectangles)
  const isOneOutline =
    isOneGroup(boxes) &&
    boundarySideLengths(boxes).every(
      (length) => length >= MINIMUM_COVER_STORY_SIDE_MM - LENGTH_TOLERANCE_MM,
    )
  if (!isOneOutline) return []
  const roofs = rectangles.flatMap((corners) => {
    const roof = acceptedRoof(
      createRoof({
        edges: corners.map((start) => ({ start })),
        pitch: values.pitch,
        overhang: values.overhang,
      }),
    )
    return roof ? [roof] : []
  })
  return roofs.length === rectangles.length ? roofs : []
}

/**
 * The roof bodies that cover a story, from the outer polygons of its rooms. A hull corner within
 * the outline tolerance of the side between its neighbors is no roof corner, and a story whose roof
 * the roof rules refuse, such as one beyond the supported extent, gets no roof.
 */
export function coverStoryRoofs(
  outerPolygons: readonly (readonly Point[])[],
  values: RoofStartingValues,
): Roof[] {
  const hull = convexHull(outerPolygons.flat())
  const roomSides = outerPolygons.flatMap(sidesOf)
  const coversHull = sidesOf(hull).every((hullSide) => isCovered(hullSide, roomSides))
  if (hull.length === 0) return []
  if (!coversHull) return rightAngleRoofs(outerPolygons, values)
  const roof = acceptedRoof(
    createRoof({
      edges: withoutCornersOnSides(hull, OUTLINE_TOLERANCE_MM).map((start) => ({ start })),
      pitch: values.pitch,
      overhang: values.overhang,
    }),
  )
  return roof ? [roof] : []
}
