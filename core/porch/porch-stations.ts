import { nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { lineIntersection } from '../geometry/segment'
import { LENGTH_TOLERANCE_MM, snapPointToDerivedGrid } from '../geometry/tolerance'
import { dot, leftNormal, shift, subtract, unit } from '../geometry/vector'
import type { Porch, PorchEdge } from '../model/porch'
import type { Point } from '../model/types'
import { PORCH_RAILING_INSET_MM } from './porch-dimensions'

/** The stations along one open edge, from its start, on the column line. */
export interface PorchEdgeStations {
  edgeId: string
  stations: Point[]
  /** One entry for each station: whether it is a wall end of a `ledger` tie, with no column. */
  atWall: boolean[]
  /** One entry for each gap between neighboring stations: whether a flight runs through it. */
  flightGaps: boolean[]
}

interface Line {
  point: Point
  direction: Point
}

interface EdgeLines {
  edge: PorchEdge
  /** The edge's own line: the wall line of an attached edge. */
  own: Line
  /** The column line: the edge's line moved inward. */
  inset: Line
}

interface Span {
  from: number
  to: number
}

function supportInset(porch: Porch): number {
  return porch.supports === undefined ? PORCH_RAILING_INSET_MM : porch.supports.pierWidth / 2
}

function outlineLines(porch: Porch): EdgeLines[] {
  const inset = supportInset(porch)
  return porch.outline.map((edge, index) => {
    const end = nextOf(porch.outline, index, edge).start
    const direction = unit(subtract(end, edge.start))
    const inward = shift(edge.start, leftNormal(edge.start, end), inset)
    return {
      edge,
      own: { point: edge.start, direction },
      inset: { point: inward, direction },
    }
  })
}

function crossing(first: Line, second: Line): Point {
  // Neighboring edges of a convex outline are never parallel; the fallback only satisfies the type.
  return (
    lineIntersection(first.point, first.direction, second.point, second.direction) ?? first.point
  )
}

/** Where an open edge ends at its neighbor: a column line corner, or a wall end under a ledger. */
function meeting(
  porch: Porch,
  own: EdgeLines,
  neighbor: EdgeLines,
): { point: Point; atWall: boolean } {
  const atWall = porch.wallTie === 'ledger' && neighbor.edge.kind === 'attached'
  return { point: crossing(own.inset, atWall ? neighbor.own : neighbor.inset), atWall }
}

function along(lines: EdgeLines, point: Point): number {
  return dot(subtract(point, lines.edge.start), lines.inset.direction)
}

function flightSpans(porch: Porch, edgeId: string): Span[] {
  return porch.steps
    .filter((flight) => flight.edgeId === edgeId)
    .map((flight) => ({
      from: flight.position - flight.width / 2,
      to: flight.position + flight.width / 2,
    }))
}

/** The ends and the flight flanks along an edge; a flank too near another station is dropped. */
function anchorStations(ends: Span, spans: Span[], pierWidth: number): number[] {
  const flanks = spans
    .flatMap((span) => [span.from - pierWidth / 2, span.to + pierWidth / 2])
    .sort((a, b) => a - b)
  const { from: first, to: last } = ends
  const kept = [first]
  const farEnough = (gap: number): boolean =>
    gap > LENGTH_TOLERANCE_MM && gap >= pierWidth - LENGTH_TOLERANCE_MM
  for (const flank of flanks) {
    const previous = kept[kept.length - 1] ?? first
    if (farEnough(flank - previous) && farEnough(last - flank)) kept.push(flank)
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
      flight || maximumSpacing === undefined ? 1 : Math.ceil((anchor - from) / maximumSpacing)
    for (let bay = 1; bay <= count; bay += 1) {
      bays.distances.push(from + ((anchor - from) * bay) / count)
      bays.flightGaps.push(flight)
    }
  })
  return bays
}

function edgeStations(porch: Porch, neighbors: EdgeLines[], own: EdgeLines): PorchEdgeStations {
  const [previous = own, following = own] = neighbors
  const start = meeting(porch, own, previous)
  const end = meeting(porch, own, following)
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
    stations: distances.map((alongEdge) =>
      snapPointToDerivedGrid(shift(own.inset.point, own.inset.direction, alongEdge)),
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
          edgeStations(
            porch,
            [nextOf(lines, index + lines.length - 2, own), nextOf(lines, index, own)],
            own,
          ),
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
