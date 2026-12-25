import { toDegrees, toRadians } from '../environment/angle-units'
import { shift } from '../geometry/vector'
import { normalAlong, pointAlong, wallPath } from '../geometry/wall-path'
import type { Bay } from '../model/bay'
import type { Point, Wall } from '../model/types'
import type { BayForm } from '../registries/bay-types'
import { facetWallId } from '../scene/bay-node-id'
import { bayTypeOf } from './bay-type-named'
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

/** A side with no angle stands square to the wall, so it takes none of the width. */
function sideReach(depth: number, angle: number | undefined): number {
  return angle === undefined ? 0 : depth / Math.tan(toRadians(angle))
}

interface BaySideAngles {
  readonly start: number | undefined
  readonly end: number | undefined
}

/** The form that lays out the facets. */
export function bayForm(bay: Bay): BayForm {
  return bayTypeOf(bay).form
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

interface BaySide {
  readonly depth: number
  /** How much of the width the side facet takes. */
  readonly reach: number
}

/**
 * The two sides of a canted or box bay: `start` is the one nearer the host wall start. A bow has
 * one depth and no side angle, whatever its record holds.
 */
function baySides(bay: Bay): { readonly start: BaySide; readonly end: BaySide } {
  const angles = sideAngles(bay)
  const endDepth = bayForm(bay) === 'bow' ? bay.depth : (bay.endDepth ?? bay.depth)
  return {
    start: { depth: bay.depth, reach: sideReach(bay.depth, angles?.start) },
    end: { depth: endDepth, reach: sideReach(endDepth, angles?.end) },
  }
}

function bayCorners(bay: Bay): BayCorner[] {
  if (bayForm(bay) === 'bow') return bowCorners(bay)
  const { start, end } = baySides(bay)
  const half = bay.width / 2
  return [
    { along: -half, out: 0 },
    { along: -half + start.reach, out: start.depth },
    { along: half - end.reach, out: end.depth },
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

/** From the start corner of the front to its end corner. `along` is below 0 when the sides cross. */
function frontRun(bay: Bay): { along: number; out: number } {
  const { start, end } = baySides(bay)
  return { along: bay.width - start.reach - end.reach, out: end.depth - start.depth }
}

/**
 * The distance between the two front corners. When the sides cross before the front, minus the
 * length by which they overlap along the wall.
 */
export function frontLength(bay: Bay): number {
  const { along, out } = frontRun(bay)
  return along < 0 ? along : Math.hypot(along, out)
}

/**
 * Degrees between the front and the line of the host wall, positive when the end side is the
 * deeper one. The angle passes 90 degrees when the sides cross before the front. 0 for a bow, and
 * for a bay with one depth while its sides do not cross; when they cross, one depth gives 180.
 */
export function frontSkew(bay: Bay): number {
  const { along, out } = frontRun(bay)
  return toDegrees(Math.atan2(out, along))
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
    id: facetWallId(bay.id, index),
    start: corners[index] as Point,
    end,
  }))
}
