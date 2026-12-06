import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { eavePlaneHeightAt, eavePlanes, nextEdge, type RoofBody } from './roof-body'

/** One trapezoid of a gable-end wall, between two distances along the edge from its start. */
export interface GableWallPiece {
  fromMm: number
  toMm: number
  topAtFrom: number
  topAtTo: number
  bottomAtFrom: number
  bottomAtTo: number
}

/** A wall under a gable edge; every top and bottom height is in mm above the host floor. */
export interface GableEndWall {
  roofId: string
  edgeId: string
  from: Point
  to: Point
  pieces: GableWallPiece[]
}

/** One eave plane's height along the edge: start + rise * fraction, fraction from 0 to 1. */
interface HeightAlongEdge {
  start: number
  rise: number
}

function heightAt(line: HeightAlongEdge, fraction: number): number {
  return line.start + line.rise * fraction
}

/**
 * The line lowest one tolerance along the edge past the fraction, ties going to the smaller rise.
 * Judging there, not at the fraction, gives a tie at the start to the line that stays lowest.
 */
function lowestLineAt(lines: readonly HeightAlongEdge[], probe: number): HeightAlongEdge {
  return lines.reduce((best, next) => {
    const gap = heightAt(next, probe) - heightAt(best, probe)
    return gap < 0 || (gap === 0 && next.rise < best.rise) ? next : best
  })
}

/**
 * The line that forms the top from the fraction, and the fraction where a line falling faster
 * drops below it. A crossing before the probe is a rounding tie there, so the break waits for the
 * probe. A break within a tolerance of the end moves to the end, so no sliver piece remains.
 */
function nextPiece(
  lines: readonly HeightAlongEdge[],
  fraction: number,
  length: number,
): { line: HeightAlongEdge; end: number } {
  const probe = fraction + LENGTH_TOLERANCE_MM / length
  const line = lowestLineAt(lines, probe)
  const crossings = lines
    .filter((other) => other.rise < line.rise)
    .map((other) => (other.start - line.start) / (line.rise - other.rise))
  const breakAt = Math.max(probe, Math.min(1, ...crossings))
  return { line, end: (1 - breakAt) * length > LENGTH_TOLERANCE_MM ? breakAt : 1 }
}

function wallPieces(body: RoofBody, from: Point, to: Point): GableWallPiece[] {
  const lines = eavePlanes(body.roof).map((plane) => {
    const start = eavePlaneHeightAt(body, plane, from)
    return { start, rise: eavePlaneHeightAt(body, plane, to) - start }
  })
  const offset = subtract(to, from)
  const length = Math.hypot(offset.x, offset.y)
  const pieces: GableWallPiece[] = []
  for (let fraction = 0; fraction < 1; ) {
    const { line, end } = nextPiece(lines, fraction, length)
    pieces.push({
      fromMm: fraction * length,
      toMm: end * length,
      topAtFrom: heightAt(line, fraction),
      topAtTo: heightAt(line, end),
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
