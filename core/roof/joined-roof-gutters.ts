import { insideHalfPlanes, signedDistance } from '../geometry/convex-clip'
import { cornerOnNeighborLine } from '../geometry/convex-loop-rules'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import type { Point } from '../model/types'
import { joinedInPairs } from './joined-in-pairs'
import { liesInside } from './joined-roof-eaves'
import type { PlacedRoofBody } from './placed-roof-bodies'
import {
  eavePlanes,
  lowestEavePlaneHeightAt,
  roofBodyPlanes,
  roofFootprint,
  type RoofBody,
  type RoofPoint,
} from './roof-body'
import { roofEaves, type RoofEaves, type RoofFascia } from './roof-eaves'
import { type RoofFace, roofFaces } from './roof-faces'
import {
  atHeight,
  endAlong,
  liesOn,
  type RoofGutterEnd,
  type RoofGutterParts,
  sharesEdge,
  sidesOf,
  surfaceHeightAt,
  type Trough,
  type TroughEdge,
  troughEdges,
  troughsOf,
} from './roof-gutters'
import { facesSplitAtCorners } from './roof-line-segments'
import { regionsHiddenFrom } from './shared-gable-line'
import { hiddenRegionsOfPlane } from './visible-roof-faces'

/** The troughs of the body on its own, not cut by any other body. */
export function troughsOfBody(body: RoofBody): Trough[] {
  if (body.roof.outline.every(({ gutter }) => gutter === undefined)) return []
  const faces = roofFaces(body)
  return troughsOf(body, faces, roofEaves(body, faces).fascias)
}

/** A trough of a body among others. */
interface CutTrough {
  trough: Trough
  /** The convex pieces of the floor that no other body hides, at the height of the floor. */
  floorPieces: RoofFace[]
  /** The straight edges around the pieces as one area, without the cuts between two pieces. */
  edges: TroughEdge[]
}

/** The two edges as one where one runs straight on into the other. */
function joinedEdge(first: TroughEdge, second: TroughEdge): TroughEdge | undefined {
  const [before, after] = pointsCoincide(second.to, first.from) ? [second, first] : [first, second]
  const runsOn =
    pointsCoincide(before.to, after.from) && cornerOnNeighborLine(before.from, before.to, after.to)
  return runsOn ? { from: before.from, to: after.to } : undefined
}

function edgesAround(pieces: readonly RoofFace[]): TroughEdge[] {
  const regions = facesSplitAtCorners(pieces, []).map(({ corners }) => corners)
  const outerEdges = regions
    .flatMap(troughEdges)
    .filter((edge) => !regions.some((region) => sharesEdge(region, edge)))
  return joinedInPairs(outerEdges, joinedEdge)
}

/**
 * The troughs of the placed body, each floor cut by the regions that hide the roof face it replaces.
 * At an inside corner the floors of both bodies lie inside the eave of the other, so a cut at the
 * height of the floor would leave a hole there (ADR-0291).
 */
function cutTroughsOf(placed: PlacedRoofBody, others: readonly PlacedRoofBody[]): CutTrough[] {
  const { roof } = placed.body
  const planes = eavePlanes(roof)
  return troughsOfBody(placed.body).map((trough) => {
    const { edgeId, floorHeight, region } = trough
    const hidden = planes
      .filter((plane) => plane.edgeId === edgeId)
      .flatMap((plane) => hiddenRegionsOfPlane(placed, plane, others))
    const floorPieces = subtractConvexPolygons(region, hidden).map((piece) => ({
      roofId: roof.id,
      corners: piece.map((point) => atHeight(point, floorHeight)),
    }))
    return { trough, floorPieces, edges: edgesAround(floorPieces) }
  })
}

/** The world height of the body's roof surface over the point, or undefined past its footprint. */
function worldSurfaceHeightAt(
  { body, elevation }: PlacedRoofBody,
  point: Point,
): number | undefined {
  const isOverRoof = insideHalfPlanes(roofFootprint(body.roof)).every(
    (side) => signedDistance(point, side) >= -LENGTH_TOLERANCE_MM,
  )
  if (!isOverRoof) return undefined
  return elevation + lowestEavePlaneHeightAt(body, roofBodyPlanes(body.roof), point)
}

/** Whether the roof surface of the other body meets the plane of the trough along the edge. */
function isOnValley(
  { placed, trough }: { placed: PlacedRoofBody; trough: Trough },
  { from, to }: TroughEdge,
  other: PlacedRoofBody,
): boolean {
  return [from, to].every((point) => {
    const otherHeight = worldSurfaceHeightAt(other, point)
    const ownHeight = placed.elevation + surfaceHeightAt(placed.body, trough, point)
    return otherHeight !== undefined && Math.abs(otherHeight - ownHeight) <= LENGTH_TOLERANCE_MM
  })
}

/** An end on each edge that a valley cuts across a trough, before equal ends of two bodies cancel. */
function valleyEndsOf(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  cutTroughs = cutTroughsOf(placed, others),
): RoofGutterEnd[] {
  return cutTroughs.flatMap(({ trough, edges }) => {
    const ownSides = insideHalfPlanes(trough.region)
    return edges
      .filter((edge) => !ownSides.some((side) => liesOn(edge, side)))
      .filter((edge) => others.some((other) => isOnValley({ placed, trough }, edge, other)))
      .map((edge) => endAlong(placed.body, trough, edge))
  })
}

/** The corners of the end with world heights, for an end of a body at the elevation. */
function worldCornersOf(end: RoofGutterEnd, elevation: number): RoofPoint[] {
  return end.corners.map((corner) => atHeight(corner, corner.height + elevation))
}

function sameCorners(first: readonly RoofPoint[], second: readonly RoofPoint[]): boolean {
  return first.every((corner) =>
    second.some(
      (other) =>
        pointsCoincide(corner, other) &&
        Math.abs(corner.height - other.height) <= LENGTH_TOLERANCE_MM,
    ),
  )
}

/**
 * The valley ends of the placed body. Two bodies with the same end on a valley have one gutter that
 * runs on around the corner, so neither gets that end.
 */
function closedValleyEnds(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  cutTroughs: CutTrough[],
): RoofGutterEnd[] {
  const ends = valleyEndsOf(placed, others, cutTroughs)
  if (ends.length === 0) return []
  const endsOfOthers = others.flatMap((other) => {
    const aroundOther = [placed, ...others.filter((body) => body !== other)]
    return valleyEndsOf(other, aroundOther).map((end) => worldCornersOf(end, other.elevation))
  })
  return ends.filter(
    (end) =>
      !endsOfOthers.some((otherEnd) =>
        sameCorners(worldCornersOf(end, placed.elevation), otherEnd),
      ),
  )
}

/** The edges that carry a side: the front behind each cut fascia, and the rest along the floor. */
function sideEdges({ trough, edges }: CutTrough, fascias: readonly RoofFascia[]): TroughEdge[] {
  const fronts = fascias
    .filter(({ edgeId }) => edgeId === trough.edgeId)
    .map(({ from, to }) => ({ from: to, to: from }))
  return [...fronts, ...edges.filter((edge) => !liesOn(edge, trough.eaveLine))]
}

/** The ends of the body on its own whose middle no other body holds. */
function visibleOwnEnds(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  ends: readonly RoofGutterEnd[],
): RoofGutterEnd[] {
  const regionsAt = (height: number): Point[][] => {
    const plane = { base: placed.elevation + height, gradient: { x: 0, y: 0 } }
    return others.flatMap((other) => regionsHiddenFrom(placed, plane, other))
  }
  return ends.filter((end) => !liesInside(end, regionsAt))
}

/**
 * The troughs of the placed body with the parts inside any other body removed. `eaves` is its cut
 * eave trim, still with the troughs of the body on its own.
 */
export function joinedRoofGutters(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
  { fascias, gutters }: RoofEaves,
): RoofGutterParts {
  const { body } = placed
  const cutTroughs = cutTroughsOf(placed, others)
  return {
    floors: cutTroughs.flatMap(({ trough: { edgeId, floorHeight }, floorPieces }) =>
      floorPieces.map(({ corners }) => ({
        roofId: body.roof.id,
        edgeId,
        height: floorHeight,
        corners: corners.map(({ x, y }) => ({ x, y })),
      })),
    ),
    sides: cutTroughs.flatMap((cut) => sidesOf(body, cut.trough, sideEdges(cut, fascias))),
    ends: [
      ...visibleOwnEnds(placed, others, gutters.ends),
      ...closedValleyEnds(placed, others, cutTroughs),
    ],
  }
}
