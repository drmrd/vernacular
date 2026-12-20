import { clipToHalfPlanes, halfPlaneLeftOf, insideHalfPlanes } from '../geometry/convex-clip'
import { cornersOf } from '../geometry/convex-loop-rules'
import {
  COINCIDENT_GRADIENT_TOLERANCE,
  LENGTH_TOLERANCE_MM,
  onOneLine,
} from '../geometry/tolerance'
import { dot, subtract } from '../geometry/vector'
import type { Point } from '../model/types'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, nextEdge, roofFootprint } from './roof-body'
import {
  clipBelowBody,
  eaveHeightPlane,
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

function heightPlanesOfEaves(placed: PlacedRoofBody): HeightPlane[] {
  return eavePlanes(placed.body.roof).map((plane) => eaveHeightPlane(placed, plane))
}

function isOnePlane(first: HeightPlane, second: HeightPlane): boolean {
  const slopeDifference = subtract(first.gradient, second.gradient)
  return (
    Math.abs(first.base - second.base) <= LENGTH_TOLERANCE_MM &&
    Math.hypot(slopeDifference.x, slopeDifference.y) < COINCIDENT_GRADIENT_TOLERANCE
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

function unsharedGableSides(body: PlacedRoofBody, other: PlacedRoofBody): GableSide[] {
  const otherSides = gableSides(other)
  return gableSides(body).filter((side) => !otherSides.some((second) => shareLine(side, second)))
}

/** The regions past a gable line of the body where a slope of `other` runs on in the same plane. */
function regionsWhereSlopeRunsOn(
  surface: OwnedSurface,
  placed: PlacedRoofBody,
  other: PlacedRoofBody,
): Point[][] {
  return unsharedGableSides(placed, other)
    .map((side) => rakeStrip(placed, side))
    .filter((strip) => strip.length > 0)
    .flatMap((strip) =>
      hiddenRegions(surface, other).map((region) =>
        clipToHalfPlanes(region, insideHalfPlanes(strip)),
      ),
    )
    .filter((region) => region.length > 0)
}

/** Whether a slope of `runner` runs on in one plane past a gable line of the gabled body. */
function runsOnPastGable(runner: PlacedRoofBody, gabled: PlacedRoofBody): boolean {
  const runnerPlanes = heightPlanesOfEaves(runner)
  const planesInCommon = heightPlanesOfEaves(gabled).filter((plane) =>
    runnerPlanes.some((other) => isOnePlane(plane, other)),
  )
  if (planesInCommon.length === 0) return false
  return unsharedGableSides(gabled, runner).some((side) =>
    planesInCommon.some((plane) => {
      const surface = { plane, order: Number.POSITIVE_INFINITY }
      const pastLine = clipToHalfPlanes(roofFootprint(gabled.body.roof), [
        halfPlaneLeftOf(side.end, side.start),
        ...insideHalfPlanes(cornersOf(runner.body.roof.outline)),
      ])
      return clipBelowBody(clipBelowBody(pastLine, surface, gabled), surface, runner).length > 0
    }),
  )
}

/**
 * The convex plan regions where a surface plane of the placed body is hidden by `other`: inside its
 * solid, under its rake past a gable line that the two bodies share, and past a gable line of the
 * placed body where a slope of `other` runs on in the same plane. A body whose slope runs on past a
 * gable line of the other keeps the surface they share, whichever comes first.
 */
export function regionsHiddenFrom(
  placed: PlacedRoofBody,
  plane: HeightPlane,
  other: PlacedRoofBody,
): Point[][] {
  const surface = { plane, order: placed.order }
  const underSharedRakes = regionsUnderSharedRakes(surface, placed, other)
  const runsOn = runsOnPastGable(placed, other)
  if (runsOnPastGable(other, placed)) {
    const yielding = { plane, order: Number.POSITIVE_INFINITY }
    return [
      ...hiddenRegions(runsOn ? surface : yielding, other),
      ...underSharedRakes,
      ...regionsWhereSlopeRunsOn(yielding, placed, other),
    ]
  }
  const keeping = { plane, order: Number.NEGATIVE_INFINITY }
  return [...hiddenRegions(runsOn ? keeping : surface, other), ...underSharedRakes]
}
