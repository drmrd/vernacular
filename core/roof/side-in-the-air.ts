import { withoutSpan, type Span } from '../geometry/rectangle-union'
import { spanInside } from '../geometry/segment-convex-span'
import { sideSpan, type Stretch } from '../geometry/stretch'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofBodyPlanes, roofFootprint } from './roof-body'
import { clipBelowBody, eaveHeightPlane, type HeightPlane } from './roof-hidden-regions'

const STEP_TOLERANCE_MM = 1

function regionOnRoof(plane: HeightPlane, other: PlacedRoofBody): Point[] {
  const surface = {
    plane: { ...plane, base: plane.base - STEP_TOLERANCE_MM },
    order: Number.POSITIVE_INFINITY,
  }
  return clipBelowBody(roofFootprint(other.body.roof), surface, other)
}

function spansOnRoofs(
  placed: PlacedRoofBody,
  side: Stretch,
  others: readonly PlacedRoofBody[],
): Span[] {
  const { to: length } = sideSpan(side)
  return roofBodyPlanes(placed.body.roof)
    .map((plane) => eaveHeightPlane(placed, plane))
    .flatMap((plane) => others.map((other) => regionOnRoof(plane, other)))
    .filter((region) => region.length > 0)
    .flatMap((region) => spanInside(side.start, side.end, region) ?? [])
    .map(({ from, to }) => ({ from: from * length, to: to * length }))
}

/**
 * Whether a part of the side of the body stands over none of the other roofs, or more than a
 * millimeter above the highest of them. Every surface is a plane, so the spans where the side does
 * not are exact.
 */
export function isSideInTheAir(
  placed: PlacedRoofBody,
  side: Stretch,
  others: readonly PlacedRoofBody[],
): boolean {
  const partsInTheAir = spansOnRoofs(placed, side, others).reduce<Span[]>(
    (parts, span) => parts.flatMap((part) => withoutSpan(part, span)),
    [sideSpan(side)],
  )
  return partsInTheAir.length > 0
}
