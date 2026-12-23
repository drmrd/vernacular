import type { Bay } from '../model/bay'
import { bayTypeNamed } from './bay-type-named'

/** The arc that the corners of a bow lie on. Angles are in radians. */
export interface BowArc {
  readonly radius: number
  /** Between the middle of the bow and either end, seen from the center of the arc. */
  readonly halfAngle: number
  /** Between one facet and the next, which is also the angle that each facet takes of the arc. */
  readonly turn: number
}

/**
 * The number of facets of a bow. The schema keeps the count optional, so a file may leave it out
 * even though the commands refuse that; such a bow takes the default count of its type.
 */
export function bowSegmentCount(bay: Bay): number {
  return bay.segments ?? bayTypeNamed(bay.type).defaults.segments ?? 0
}

/** The arc through both ends of the bow and the point at its depth in the middle (spec 4.3). */
export function bowArc(bay: Bay): BowArc {
  const { width, depth } = bay
  const halfAngle = 2 * Math.atan((2 * depth) / width)
  return {
    radius: ((width / 2) ** 2 + depth ** 2) / (2 * depth),
    halfAngle,
    turn: (2 * halfAngle) / bowSegmentCount(bay),
  }
}

/** The length of every facet of a bow at its centerline. */
export function bowFacetLength(bay: Bay): number {
  const { radius, turn } = bowArc(bay)
  return 2 * radius * Math.sin(turn / 2)
}

/**
 * The corners of a bow at equal angles on its arc, from the start of the host wall: `along` from
 * the middle of the bow toward the wall end, `out` from the wall.
 */
export function bowCorners(bay: Bay): { along: number; out: number }[] {
  const { radius, halfAngle, turn } = bowArc(bay)
  return Array.from({ length: bowSegmentCount(bay) + 1 }, (_, corner) => {
    const angle = corner * turn - halfAngle
    return { along: radius * Math.sin(angle), out: bay.depth - radius * (1 - Math.cos(angle)) }
  })
}
