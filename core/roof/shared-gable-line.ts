import { clipToHalfPlanes, halfPlaneLeftOf } from '../geometry/convex-clip'
import { onOneLine } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, nextEdge, roofFootprint } from './roof-body'
import {
  clipBelowBody,
  hiddenRegions,
  type HeightPlane,
  type OwnedSurface,
} from './roof-hidden-regions'

export interface GableSide {
  start: Point
  end: Point
}

export function gableSides({ body: { roof } }: PlacedRoofBody): GableSide[] {
  return roof.outline.flatMap((edge, index) =>
    edge.kind === 'gable' ? [{ start: edge.start, end: nextEdge(roof, index, edge).start }] : [],
  )
}

/** Whether the two gable sides lie on one line with the roof on the same side of it. */
export function shareLine(first: GableSide, second: GableSide): boolean {
  return (
    onOneLine(first.start, first.end, second.start, second.end) &&
    dot(subtract(first.end, first.start), subtract(second.end, second.start)) > 0
  )
}

/** The footprint of the body past the line of a gable side, between the plate lines of its eaves. */
function rakeStrip({ body: { roof } }: PlacedRoofBody, side: GableSide): Point[] {
  const betweenEaves = eavePlanes(roof).map(({ origin, inward }) => ({
    normal: inward,
    offset: dot(origin, inward),
  }))
  return clipToHalfPlanes(roofFootprint(roof), [
    halfPlaneLeftOf(side.end, side.start),
    ...betweenEaves,
  ])
}

/**
 * The regions past a gable line that both bodies share, where the surface lies at or below the
 * roof of `other`. The two rakes cover the same strip there, so the higher roof draws it alone.
 */
function regionsUnderSharedRakes(
  surface: OwnedSurface,
  placed: PlacedRoofBody,
  other: PlacedRoofBody,
): Point[][] {
  const ownSides = gableSides(placed)
  return gableSides(other)
    .filter((side) => ownSides.some((own) => shareLine(own, side)))
    .map((side) => clipBelowBody(rakeStrip(other, side), surface, other))
    .filter((region) => region.length > 0)
}

/**
 * The convex plan regions where a surface plane of the placed body is hidden by `other`: inside its
 * solid, and under its rake past a gable line that the two bodies share.
 */
export function regionsHiddenFrom(
  placed: PlacedRoofBody,
  plane: HeightPlane,
  other: PlacedRoofBody,
): Point[][] {
  const surface = { plane, order: placed.order }
  return [...hiddenRegions(surface, other), ...regionsUnderSharedRakes(surface, placed, other)]
}
