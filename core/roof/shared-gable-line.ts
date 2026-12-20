import { clipToHalfPlanes, halfPlaneLeftOf, type HalfPlane } from '../geometry/convex-clip'
import { onOneLine } from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, nextEdge, roofFootprint } from './roof-body'
import {
  clipBelowBody,
  hiddenRegions,
  keepsShared,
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

function pastGableSide({ start, end }: GableSide): HalfPlane {
  return halfPlaneLeftOf(end, start)
}

/** The footprint of the body past the line of a gable side, between the plate lines of its eaves. */
function rakeStrip({ body: { roof } }: PlacedRoofBody, side: GableSide): Point[] {
  const betweenEaves = eavePlanes(roof).map(({ origin, inward }) => ({
    normal: inward,
    offset: dot(origin, inward),
  }))
  return clipToHalfPlanes(roofFootprint(roof), [pastGableSide(side), ...betweenEaves])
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
 * The plan areas where `other` keeps a surface that the two bodies share. A body past one of its own
 * gable lines has only a rake there, so it gives way to a body that is not. Between two bodies that
 * are equal in this, the first in the pass keeps the surface. One order thus ranks all bodies at a
 * point, and one of them always keeps the surface.
 */
function areasWhereOtherKeepsShared(placed: PlacedRoofBody, other: PlacedRoofBody): HalfPlane[][] {
  const pastOwnGables = gableSides(placed).map(pastGableSide)
  const withinOtherGables = gableSides(other).map(({ start, end }) => halfPlaneLeftOf(start, end))
  return keepsShared(other.order, placed.order)
    ? [withinOtherGables, ...pastOwnGables.map((pastLine) => [pastLine])]
    : pastOwnGables.map((pastLine) => [pastLine, ...withinOtherGables])
}

/** The regions inside the solid of `other`, with a surface that the two bodies share judged by area. */
function regionsInsideSolid(
  placed: PlacedRoofBody,
  plane: HeightPlane,
  other: PlacedRoofBody,
): Point[][] {
  const below = hiddenRegions({ plane, order: Number.NEGATIVE_INFINITY }, other)
  const belowOrShared = hiddenRegions({ plane, order: Number.POSITIVE_INFINITY }, other)
  const sharedAndHidden = areasWhereOtherKeepsShared(placed, other)
    .flatMap((area) => belowOrShared.map((region) => clipToHalfPlanes(region, area)))
    .filter((region) => region.length > 0)
  return [...below, ...sharedAndHidden]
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
  if (gableSides(placed).length + gableSides(other).length === 0) {
    return hiddenRegions(surface, other)
  }
  return [
    ...regionsInsideSolid(placed, plane, other),
    ...regionsUnderSharedRakes(surface, placed, other),
  ]
}
