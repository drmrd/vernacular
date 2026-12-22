import { toRadians } from '../environment/angle-units'
import { shift } from '../geometry/vector'
import { normalAlong, pointAlong, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Point, Wall } from '../model/types'
import { builtinBayTypes, type BayForm } from '../registries/bay-types'
import { getEntry } from '../registries/registry'
import { bayTypeNamed } from './bay-type-named'
import { bowCorners } from './bow-arc'

/** One facet of a bay as a stretch of wall centerline. */
export interface BayFacetLine {
  /** 0 is the facet nearest the start of the host wall. */
  readonly index: number
  /** Usable wherever a wall id is used. */
  readonly id: string
  readonly start: Point
  readonly end: Point
}

/** A corner of a bay: `along` from the middle of the bay toward the wall end, `out` from the wall. */
interface BayCorner {
  readonly along: number
  readonly out: number
}

/** How much of the width a side facet takes. A side with no angle stands square to the wall. */
function sideReach(depth: number, angle: number | undefined): number {
  return angle === undefined ? 0 : depth / Math.tan(toRadians(angle))
}

interface BaySideAngles {
  readonly start: number | undefined
  readonly end: number | undefined
}

/** The form that lays out the facets. A type that the registry does not hold is laid out canted. */
export function bayForm(bay: Bay): BayForm {
  return getEntry(builtinBayTypes, bay.type)?.form ?? 'canted'
}

/**
 * The angles of the two sides in degrees. Undefined for a box, whose sides stand square, and for a
 * bow, whose facets follow its arc.
 */
export function sideAngles(bay: Bay): BaySideAngles | undefined {
  return bayForm(bay) === 'canted'
    ? { start: bay.sideAngle, end: bay.endSideAngle ?? bay.sideAngle }
    : undefined
}

function bayCorners(bay: Bay): BayCorner[] {
  if (bayForm(bay) === 'bow') {
    const segments = bay.segments ?? bayTypeNamed(bay.type).defaults.segments ?? 0
    return bowCorners({ ...bay, segments })
  }
  const angles = sideAngles(bay)
  const half = bay.width / 2
  return [
    { along: -half, out: 0 },
    { along: -half + sideReach(bay.depth, angles?.start), out: bay.depth },
    { along: half - sideReach(bay.depth, angles?.end), out: bay.depth },
    { along: half, out: 0 },
  ]
}

/** The length of each facet, from the one nearest the start of the host wall. */
export function facetLengths(bay: Bay): number[] {
  const corners = bayCorners(bay)
  return corners.slice(1).map((corner, index) => {
    const before = corners[index] as BayCorner
    return Math.hypot(corner.along - before.along, corner.out - before.out)
  })
}

/** What the sides leave of the width for the front. Below 0 when the sides cross. */
export function frontLength(bay: Bay): number {
  const angles = sideAngles(bay)
  return bay.width - sideReach(bay.depth, angles?.start) - sideReach(bay.depth, angles?.end)
}

/** The facets of a bay in plan, from the one nearest the start of the host wall. */
export function bayFacets(bay: Bay, hostWall: Pick<Wall, 'start' | 'end'>): BayFacetLine[] {
  const path = wallPath(hostWall)
  const outward = bay.side === 'positive' ? 1 : -1
  const corners = bayCorners(bay).map(({ along, out }) =>
    shift(pointAlong(path, bay.position + along), normalAlong(path, bay.position), out * outward),
  )
  return corners.slice(1).map((end, index) => ({
    index,
    id: `bay:${bay.id}:facet:${index}`,
    start: corners[index] as Point,
    end,
  }))
}
