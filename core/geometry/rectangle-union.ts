/**
 * The union of rectangles that share one orientation, each given as its corners in order. The
 * rectangles are the maximal rectangles of their union, as `maximalRectangles` returns them.
 */

import type { Point } from '../model/types'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { dot, leftPerp, subtract, unit } from './vector'

export interface Span {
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

export function spanOf(values: readonly number[]): Span {
  return { from: Math.min(...values), to: Math.max(...values) }
}

function frameBoxes(rectangles: readonly (readonly Point[])[]): FrameBox[] {
  const [firstCorner, nextCorner] = rectangles[0] ?? []
  if (!firstCorner || !nextCorner) return []
  const along = unit(subtract(nextCorner, firstCorner))
  const across = leftPerp(along)
  return rectangles.map((corners) => ({
    along: spanOf(corners.map((corner) => dot(corner, along))),
    across: spanOf(corners.map((corner) => dot(corner, across))),
  }))
}

export function overlapLength(a: Span, b: Span): number {
  return Math.min(a.to, b.to) - Math.max(a.from, b.from)
}

function overlapsWithArea(a: FrameBox, b: FrameBox): boolean {
  return (
    overlapLength(a.along, b.along) > LENGTH_TOLERANCE_MM &&
    overlapLength(a.across, b.across) > LENGTH_TOLERANCE_MM
  )
}

/**
 * Whether the rectangles form one group, where two rectangles join when they overlap with some
 * area. Rectangles that only touch along a side or at a corner do not join.
 */
export function isOneOverlappingGroup(rectangles: readonly (readonly Point[])[]): boolean {
  const boxes = frameBoxes(rectangles)
  const reached = new Set(boxes.slice(0, 1))
  const queue = [...reached]
  for (const box of queue) {
    for (const other of boxes) {
      if (!reached.has(other) && overlapsWithArea(box, other)) {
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

/** The parts of the piece that the cut leaves, none of them shorter than the length tolerance. */
export function withoutSpan(piece: Span, cut: Span): Span[] {
  return [
    { from: piece.from, to: Math.min(piece.to, cut.from) },
    { from: Math.max(piece.from, cut.to), to: piece.to },
  ].filter((rest) => rest.to - rest.from > LENGTH_TOLERANCE_MM)
}

/**
 * The pieces of a box side that no box crosses, so that lie on the boundary of the union. A box
 * that touches the side from outside without crossing it is not subtracted, which is why the boxes
 * must be maximal: abutting boxes that are not maximal would report their shared line as boundary.
 */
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

/**
 * The lengths of the sides of the boundary of the rectangles' union, courtyard sides included.
 * The rectangles must be the maximal rectangles of their union: a rectangle that touches a side
 * from outside without crossing it is not subtracted from that side, so abutting rectangles that
 * are not maximal would report their shared line as boundary.
 */
export function boundarySideLengths(rectangles: readonly (readonly Point[])[]): number[] {
  const boxes = frameBoxes(rectangles)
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
