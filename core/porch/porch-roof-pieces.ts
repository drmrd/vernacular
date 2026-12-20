import { cornersOf, nextOf, previousOf } from '../geometry/convex-loop-rules'
import { maximalRectangles } from '../geometry/maximal-rectangles'
import { overlapLength, spanOf, type Span } from '../geometry/rectangle-union'
import { LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import { crossProduct, dot, shift, subtract, unit } from '../geometry/vector'
import type { PorchEdge } from '../model/porch'
import type { Point } from '../model/types'

export interface Stretch {
  start: Point
  end: Point
}

/** An outline edge with the corner it ends at. */
export interface OutlineEdge extends PorchEdge {
  end: Point
}

/** A side of a roof body with the outline edges that it stands for, in order along the side. */
export interface RoofPieceSide {
  start: Point
  first: OutlineEdge
  edges: OutlineEdge[]
}

/** A side of a rectangle; a side where the rectangle was cut stands for the arm edge there. */
interface RectangleSide {
  start: Point
  cutAlong?: OutlineEdge | undefined
}

/** The four sides, counterclockwise. */
type RectangleSides = readonly RectangleSide[]

interface EdgeOnSide {
  edge: OutlineEdge
  /** The part of the side that the edge lies along, measured from the start of the side. */
  span: Span
}

/** The edges of one kind that follow each other along a side. */
type EdgeRun = EdgeOnSide[]

/** How far the edge reaches along the side, or undefined for an edge on another line. */
export function spanOnSide(side: Stretch, edge: Stretch): Span | undefined {
  const direction = unit(subtract(side.end, side.start))
  const offsets = [edge.start, edge.end].map((point) => subtract(point, side.start))
  const liesOnLine = offsets.every(
    (offset) => Math.abs(crossProduct(direction, offset)) <= OUTLINE_TOLERANCE_MM,
  )
  return liesOnLine ? spanOf(offsets.map((offset) => dot(offset, direction))) : undefined
}

export function sideSpan(side: Stretch): Span {
  const run = subtract(side.end, side.start)
  return { from: 0, to: Math.hypot(run.x, run.y) }
}

function edgesOnSide(side: Stretch, outline: readonly OutlineEdge[]): EdgeOnSide[] {
  return outline
    .flatMap((edge) => {
      const span = spanOnSide(side, edge)
      const sharesLength =
        span !== undefined && overlapLength(sideSpan(side), span) > LENGTH_TOLERANCE_MM
      return sharesLength ? [{ edge, span }] : []
    })
    .sort((first, second) => first.span.from - second.span.from)
}

function runsOfOneKind(edges: readonly EdgeOnSide[]): EdgeRun[] {
  const runs: EdgeRun[] = []
  for (const edgeOnSide of edges) {
    const run = runs.at(-1)
    if (run?.[0]?.edge.kind === edgeOnSide.edge.kind) run.push(edgeOnSide)
    else runs.push([edgeOnSide])
  }
  return runs
}

/** The edge runs along each side; a cut side stands for its arm edge alone. */
function runsAlongSides(sides: RectangleSides, outline: readonly OutlineEdge[]): EdgeRun[][] {
  return sides.map((side, index) => {
    const stretch = { start: side.start, end: nextOf(sides, index, side).start }
    const edges =
      side.cutAlong === undefined
        ? edgesOnSide(stretch, outline)
        : [{ edge: side.cutAlong, span: sideSpan(stretch) }]
    return runsOfOneKind(edges)
  })
}

/**
 * The first side, counterclockwise, with runs of both kinds. Of mixed sides that meet at a corner
 * the one before the corner comes first, so the pieces do not depend on where the rectangle starts.
 */
function mixedSideIndex(runs: readonly EdgeRun[][]): number {
  const isMixed = runs.map((sideRuns) => sideRuns.length > 1)
  const firstOfMixed = isMixed.findIndex((mixed, index) => mixed && isMixed.at(index - 1) === false)
  return firstOfMixed === -1 ? isMixed.indexOf(true) : firstOfMixed
}

/** An end of a piece: how far the end of the rectangle moves, and the arm edge it is cut along. */
interface PieceEnd {
  moveBy: number
  cutAlong: OutlineEdge | undefined
}

/** The two ends of the piece for one run, along the side that the runs lie on. */
function pieceEnds(
  runs: readonly EdgeRun[],
  index: number,
  { outline, length }: { outline: readonly OutlineEdge[]; length: number },
): { near: PieceEnd; far: PieceEnd } {
  const before = runs[index - 1]?.at(-1)
  const after = runs[index + 1]?.[0]
  return {
    near: {
      moveBy: before === undefined ? 0 : before.span.to,
      cutAlong: before && nextOf(outline, outline.indexOf(before.edge), before.edge),
    },
    far: {
      moveBy: after === undefined ? 0 : after.span.from - length,
      cutAlong: after && previousOf(outline, outline.indexOf(after.edge), after.edge),
    },
  }
}

/**
 * One piece for each run along the divided side. A piece keeps the depth of the rectangle and
 * reaches from the end of the run before it to the start of the run after it. At such a cut it ends
 * along the arm edge that leaves the side there.
 */
function piecesAlongSide(
  sides: RectangleSides,
  divided: RectangleSide,
  { runs, outline }: { runs: readonly EdgeRun[]; outline: readonly OutlineEdge[] },
): RectangleSides[] {
  const index = sides.indexOf(divided)
  const farSide = nextOf(sides, index, divided)
  const nearSide = previousOf(sides, index, divided)
  const direction = unit(subtract(farSide.start, divided.start))
  const { to: length } = sideSpan({ start: divided.start, end: farSide.start })
  return runs.map((_run, runIndex) => {
    const { near, far } = pieceEnds(runs, runIndex, { outline, length })
    return sides.map((side) => {
      const end = side === divided || side === nearSide ? near : far
      const cutAlong = side === nearSide || side === farSide ? end.cutAlong : undefined
      return {
        start: shift(side.start, direction, end.moveBy),
        cutAlong: cutAlong ?? side.cutAlong,
      }
    })
  })
}

/** The sides with their edges, or undefined when a side stands for no outline edge. */
function pieceOf(sides: RectangleSides, runs: readonly EdgeRun[][]): RoofPieceSide[] | undefined {
  const piece = sides.flatMap(({ start }, index) => {
    const edges = (runs[index] ?? []).flat().map(({ edge }) => edge)
    const [first] = edges
    return first === undefined ? [] : [{ start, first, edges }]
  })
  return piece.length === sides.length ? piece : undefined
}

/**
 * The rectangle divided until no side lies along an attached edge and an open edge. A piece with a
 * side along no outline edge is left out: the rectangle of the arm that opens there covers it. The
 * pieces are in clockwise order along the divided side.
 */
function dividedAtWallEnds(
  sides: RectangleSides,
  outline: readonly OutlineEdge[],
): RoofPieceSide[][] {
  const runs = runsAlongSides(sides, outline)
  const mixed = mixedSideIndex(runs)
  const divided = sides[mixed]
  if (divided === undefined) {
    const piece = pieceOf(sides, runs)
    return piece === undefined ? [] : [piece]
  }
  return piecesAlongSide(sides, divided, { runs: runs[mixed] ?? [], outline })
    .reverse()
    .flatMap((pieceSides) => dividedAtWallEnds(pieceSides, outline))
}

/** The point with no negative zero, which turning the rectangles back into the plan can leave. */
function withoutNegativeZero({ x, y }: Point): Point {
  return { x: x + 0, y: y + 0 }
}

/**
 * The plan of each roof body of a right-angled outline: one for each maximal rectangle, largest
 * first, divided where a wall ends along one of its sides (ADR-0281).
 */
export function porchRoofPieces(porchOutline: readonly PorchEdge[]): RoofPieceSide[][] {
  const outline = porchOutline.map((edge, index) => ({
    ...edge,
    end: nextOf(porchOutline, index, edge).start,
  }))
  return maximalRectangles([cornersOf(outline)], OUTLINE_TOLERANCE_MM).flatMap((corners) =>
    dividedAtWallEnds(
      corners.map((corner) => ({ start: withoutNegativeZero(corner) })),
      outline,
    ),
  )
}
