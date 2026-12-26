import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { alongEdge, valueAt, type AlongEdge } from './along-edge'
import { eavePlaneHeightAt, nextEdge, roofBodyPlanes, type RoofBody } from './roof-body'

/** One trapezoid of a gable-end wall, between two distances along the edge from its start. */
export interface GableWallPiece {
  fromMm: number
  toMm: number
  topAtFrom: number
  topAtTo: number
  bottomAtFrom: number
  bottomAtTo: number
  /**
   * Set when the bottom is the roof of a body of the same floor whose own gable wall stands on the
   * line of this one.
   */
  aboveSharedGable?: true
}

/** A wall under a gable edge; every top and bottom height is in mm above the host floor. */
export interface GableEndWall {
  roofId: string
  edgeId: string
  from: Point
  to: Point
  pieces: GableWallPiece[]
}

/**
 * The line lowest one tolerance along the edge past the fraction, ties going to the smaller rise.
 * Judging there, not at the fraction, gives a tie at the start to the line that stays lowest.
 */
function lowestLineAt(lines: readonly AlongEdge[], probe: number): AlongEdge {
  return lines.reduce((best, next) => {
    const gap = valueAt(next, probe) - valueAt(best, probe)
    return gap < 0 || (gap === 0 && next.rise < best.rise) ? next : best
  })
}

/**
 * The line that forms the top from the fraction, and the fraction where a line falling faster
 * drops below it. A crossing before the probe is a rounding tie there, so the break waits for the
 * probe. A break within a tolerance of the end moves to the end, so no sliver piece remains.
 */
function nextPiece(
  lines: readonly AlongEdge[],
  fraction: number,
  length: number,
): { line: AlongEdge; end: number } {
  const probe = fraction + LENGTH_TOLERANCE_MM / length
  const line = lowestLineAt(lines, probe)
  const crossings = lines
    .filter((other) => other.rise < line.rise)
    .map((other) => (other.start - line.start) / (line.rise - other.rise))
  const breakAt = Math.max(probe, Math.min(1, ...crossings))
  return { line, end: (1 - breakAt) * length > LENGTH_TOLERANCE_MM ? breakAt : 1 }
}

function wallPieces(body: RoofBody, from: Point, to: Point): GableWallPiece[] {
  const lines = roofBodyPlanes(body.roof).map((plane) =>
    alongEdge(from, to, (point) => eavePlaneHeightAt(body, plane, point)),
  )
  const offset = subtract(to, from)
  const length = Math.hypot(offset.x, offset.y)
  const pieces: GableWallPiece[] = []
  for (let fraction = 0; fraction < 1; ) {
    const { line, end } = nextPiece(lines, fraction, length)
    pieces.push({
      fromMm: fraction * length,
      toMm: end * length,
      topAtFrom: valueAt(line, fraction),
      topAtTo: valueAt(line, end),
      bottomAtFrom: body.plateHeight,
      bottomAtTo: body.plateHeight,
    })
    fraction = end
  }
  return pieces
}

/** One wall for each gable edge, in outline order. */
export function gableEndWalls(body: RoofBody): GableEndWall[] {
  const { outline } = body.roof
  return outline.flatMap((edge, index) => {
    if (edge.kind !== 'gable') return []
    const to = nextEdge(body.roof, index, edge).start
    return [
      {
        roofId: body.roof.id,
        edgeId: edge.id,
        from: edge.start,
        to,
        pieces: wallPieces(body, edge.start, to),
      },
    ]
  })
}
