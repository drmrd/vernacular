import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import { eavePlaneHeightAt, eavePlanes, type RoofBody } from './roof-body'

/** One trapezoid of a gable-end wall, between two distances along the edge from its start. */
export interface GableWallPiece {
  fromMm: number
  toMm: number
  topAtFrom: number
  topAtTo: number
  bottomAtFrom: number
  bottomAtTo: number
}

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

/** The line lowest just after the fraction: the lowest there, ties going to the smaller rise. */
function lowestLineAfter(lines: readonly HeightAlongEdge[], fraction: number): HeightAlongEdge {
  return lines.reduce((best, next) => {
    const gap = heightAt(next, fraction) - heightAt(best, fraction)
    if (Math.abs(gap) <= LENGTH_TOLERANCE_MM) return next.rise < best.rise ? next : best
    return gap < 0 ? next : best
  })
}

/** The first fraction past this one where a line falling faster drops below the lowest. */
function nextBreak(lines: readonly HeightAlongEdge[], fraction: number, length: number): number {
  const lowest = lowestLineAfter(lines, fraction)
  const crossings = lines
    .filter((line) => line.rise < lowest.rise)
    .map((line) => (line.start - lowest.start) / (lowest.rise - line.rise))
    .filter((crossing) => (crossing - fraction) * length > LENGTH_TOLERANCE_MM)
  return Math.min(1, ...crossings)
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
    const lowest = lowestLineAfter(lines, fraction)
    const end = nextBreak(lines, fraction, length)
    pieces.push({
      fromMm: fraction * length,
      toMm: end * length,
      topAtFrom: heightAt(lowest, fraction),
      topAtTo: heightAt(lowest, end),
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
    // `edge` only satisfies the type checker: the index is always within the outline.
    const to = (outline[(index + 1) % outline.length] ?? edge).start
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
