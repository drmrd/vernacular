import type { Point } from '../model/types'
import { distance } from './point'
import { LENGTH_TOLERANCE_MM } from './tolerance'
import { shift, subtract, unit, dot } from './vector'

export interface OutlineSnap {
  /** The snapped point: a corner of an outline, or the nearest point of a side. */
  readonly point: Point
  /** Unit direction of the side snapped to; for a corner, of the side that leaves it. */
  readonly along: Point
  readonly kind: 'corner' | 'side'
}

interface Side {
  readonly start: Point
  readonly along: Point
  readonly length: number
}

interface Candidate {
  readonly snap: OutlineSnap
  readonly gap: number
}

/** The sides of an outline in traversal order, leaving out sides of zero length. */
function sidesOf(outline: readonly Point[]): Side[] {
  return outline.flatMap((start, index) => {
    const end = outline[(index + 1) % outline.length] ?? start
    const length = distance(start, end)
    if (length < LENGTH_TOLERANCE_MM) {
      return []
    }
    return [{ start, along: unit(subtract(end, start)), length }]
  })
}

function cornerCandidate(point: Point, side: Side): Candidate {
  const corner = { x: side.start.x, y: side.start.y }
  return {
    snap: { point: corner, along: side.along, kind: 'corner' },
    gap: distance(point, corner),
  }
}

function sideCandidate(point: Point, side: Side): Candidate {
  const reach = dot(subtract(point, side.start), side.along)
  const onSide = shift(side.start, side.along, Math.max(0, Math.min(side.length, reach)))
  return { snap: { point: onSide, along: side.along, kind: 'side' }, gap: distance(point, onSide) }
}

function nearestWithin(
  candidates: readonly Candidate[],
  toleranceMm: number,
): OutlineSnap | undefined {
  const nearest = candidates.reduce<Candidate | undefined>(
    (best, candidate) => (best === undefined || candidate.gap < best.gap ? candidate : best),
    undefined,
  )
  return nearest !== undefined && nearest.gap <= toleranceMm ? nearest.snap : undefined
}

/**
 * Snaps `point` to the nearest corner of any outline within `toleranceMm`, or failing that to the
 * nearest point of a side within it. A corner wins over a side; a side is a segment, not a line.
 */
export function snapToOutlines(
  point: Point,
  outlines: readonly (readonly Point[])[],
  toleranceMm: number,
): OutlineSnap | undefined {
  const sides = outlines.flatMap(sidesOf)
  return (
    nearestWithin(
      sides.map((side) => cornerCandidate(point, side)),
      toleranceMm,
    ) ??
    nearestWithin(
      sides.map((side) => sideCandidate(point, side)),
      toleranceMm,
    )
  )
}
