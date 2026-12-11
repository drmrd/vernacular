import { nextOf, previousOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { LENGTH_TOLERANCE_MM, snapPointToDerivedGrid } from '../geometry/tolerance'
import { dot, shift, subtract } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { lineCrossing, movedEdgeLine, type Line } from './porch-column-line'
import { PORCH_RAILING_INSET_MM } from './porch-dimensions'

/** The stations along one open edge, from its start, on the column line. */
export interface PorchEdgeStations {
  edgeId: string
  /** The unit direction of the station line, which stays defined when stations coincide or cross. */
  direction: Point
  stations: Point[]
  /** One entry for each station: whether it is a wall end of a `ledger` tie, with no column. */
  atWall: boolean[]
  /** One entry for each gap between neighboring stations: whether a flight runs through it. */
  flightGaps: boolean[]
}

interface EdgeLines {
  edge: PorchEdge
  /** The edge's own line: the wall line of an attached edge. */
  own: Line
  /** The line the stations stand on: the column line, or the railing line with no supports. */
  stationLine: Line
}

interface Span {
  from: number
  to: number
}

function stationLineInset(porch: Porch): number {
  return porch.supports === undefined ? PORCH_RAILING_INSET_MM : porch.supports.pierWidth / 2
}

function outlineLines(porch: Porch): EdgeLines[] {
  const inset = stationLineInset(porch)
  return porch.outline.map((edge, index) => {
    const end = nextOf(porch.outline, index, edge).start
    return {
      edge,
      own: movedEdgeLine(edge.start, end, 0),
      stationLine: movedEdgeLine(edge.start, end, inset),
    }
  })
}

function crossing(first: Line, second: Line): Point {
  // Neighboring edges of a convex outline are never parallel; the fallback only satisfies the type.
  return lineCrossing(first, second) ?? first.point
}

/** Where an open edge ends at its neighbor: a column line corner, or a wall end under a ledger. */
function edgeEnd(
  porch: Porch,
  own: EdgeLines,
  neighbor: EdgeLines,
): { point: Point; atWall: boolean } {
  const atWall = porch.wallTie === 'ledger' && neighbor.edge.kind === 'attached'
  return { point: crossing(own.stationLine, atWall ? neighbor.own : neighbor.stationLine), atWall }
}

/** Distances along an edge are measured from its start, the same reference as a flight position. */
function along(lines: EdgeLines, point: Point): number {
  return dot(subtract(point, lines.edge.start), lines.stationLine.direction)
}

function flightSpans(porch: Porch, edgeId: string): Span[] {
  return porch.steps
    .filter((flight) => flight.edgeId === edgeId)
    .map((flight) => ({
      from: flight.position - flight.width / 2,
      to: flight.position + flight.width / 2,
    }))
}

/** Whether a position lies inside a span widened by `margin` on each side. */
function insideWidened(position: number, span: Span, margin: number): boolean {
  return (
    position > span.from - margin + LENGTH_TOLERANCE_MM &&
    position < span.to + margin - LENGTH_TOLERANCE_MM
  )
}

/**
 * The flanks of every flight, left out where any flight's widened span holds them. A flight's own
 * flanks sit on the edge of its widened span, which is outside it, so no self check is needed.
 */
function unobstructedFlanks(spans: Span[], pierWidth: number): number[] {
  const halfPier = pierWidth / 2
  return spans
    .flatMap((span) =>
      [span.from - halfPier, span.to + halfPier].filter(
        (flank) => !spans.some((other) => insideWidened(flank, other, halfPier)),
      ),
    )
    .sort((a, b) => a - b)
}

/** The ends and the flight flanks along an edge; a flank too near another station is dropped. */
function anchorStations(ends: Span, spans: Span[], pierWidth: number): number[] {
  const { from: first, to: last } = ends
  const kept = [first]
  let previous = first
  const farEnough = (gap: number): boolean =>
    gap > LENGTH_TOLERANCE_MM && gap >= pierWidth - LENGTH_TOLERANCE_MM
  for (const flank of unobstructedFlanks(spans, pierWidth)) {
    if (farEnough(flank - previous) && farEnough(last - flank)) {
      kept.push(flank)
      previous = flank
    }
  }
  return [...kept, last]
}

function runsThrough(spans: Span[], from: number, to: number): boolean {
  return spans.some(
    (span) => from < span.to - LENGTH_TOLERANCE_MM && to > span.from + LENGTH_TOLERANCE_MM,
  )
}

interface Bays {
  distances: number[]
  flightGaps: boolean[]
}

/** Divides each gap that no flight runs through into equal bays no longer than the spacing. */
function divideIntoBays(
  anchors: number[],
  spans: Span[],
  maximumSpacing: number | undefined,
): Bays {
  const bays: Bays = { distances: anchors.slice(0, 1), flightGaps: [] }
  anchors.slice(1).forEach((anchor, gapIndex) => {
    const from = anchors[gapIndex] ?? anchor
    const flight = runsThrough(spans, from, anchor)
    const count =
      flight || maximumSpacing === undefined
        ? 1
        : Math.max(1, Math.ceil((anchor - from - LENGTH_TOLERANCE_MM) / maximumSpacing))
    for (let bay = 1; bay <= count; bay += 1) {
      bays.distances.push(from + ((anchor - from) * bay) / count)
      bays.flightGaps.push(flight)
    }
  })
  return bays
}

interface Neighbors {
  previous: EdgeLines
  following: EdgeLines
}

function edgeStations(
  porch: Porch,
  own: EdgeLines,
  { previous, following }: Neighbors,
): PorchEdgeStations {
  const start = edgeEnd(porch, own, previous)
  const end = edgeEnd(porch, own, following)
  const spans = flightSpans(porch, own.edge.id)
  const anchors = anchorStations(
    { from: along(own, start.point), to: along(own, end.point) },
    spans,
    porch.supports?.pierWidth ?? 0,
  )
  const { distances, flightGaps } = divideIntoBays(anchors, spans, porch.supports?.maximumSpacing)
  const last = distances.length - 1
  return {
    edgeId: own.edge.id,
    direction: own.stationLine.direction,
    stations: distances.map((alongEdge) =>
      snapPointToDerivedGrid(shift(own.stationLine.point, own.stationLine.direction, alongEdge)),
    ),
    atWall: distances.map(
      (_, index) => (index === 0 && start.atWall) || (index === last && end.atWall),
    ),
    flightGaps,
  }
}

/** The stations of every open edge, in outline order. */
export function porchEdgeStations(porch: Porch): PorchEdgeStations[] {
  const lines = outlineLines(porch)
  return lines.flatMap((own, index) =>
    own.edge.kind === 'open'
      ? [
          edgeStations(porch, own, {
            previous: previousOf(lines, index, own),
            following: nextOf(lines, index, own),
          }),
        ]
      : [],
  )
}

/** Every column position once, in outline order. Empty with no supports. Never a wall end. */
export function porchColumnPositions(porch: Porch): Point[] {
  if (porch.supports === undefined) return []
  const candidates = porchEdgeStations(porch).flatMap((edge) =>
    edge.stations.filter((_, index) => !edge.atWall[index]),
  )
  return candidates.filter(
    (point, index) =>
      !candidates.slice(0, index).some((other) => distance(point, other) <= LENGTH_TOLERANCE_MM),
  )
}
