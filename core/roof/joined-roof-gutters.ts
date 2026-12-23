import { cornerOnNeighborLine } from '../geometry/convex-loop-rules'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { distance } from '../geometry/point'
import { spanInside } from '../geometry/segment-convex-span'
import { LENGTH_TOLERANCE_MM, pointsCoincide } from '../geometry/tolerance'
import { leftNormal, shift } from '../geometry/vector'
import { joinedInPairs } from './joined-in-pairs'
import { pointAt, spansOutside } from './joined-roof-eaves'
import { ROOF_LINE_SAMPLE_MM } from './joined-roof-lines'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { eavePlanes, type RoofBody } from './roof-body'
import { roofEaves } from './roof-eaves'
import { type RoofFace, roofFaces } from './roof-faces'
import {
  atHeight,
  endAlong,
  isAlongTrough,
  NO_GUTTER_PARTS,
  type RoofGutterEnd,
  type RoofGutterParts,
  sharesEdge,
  sidesOf,
  type Trough,
  type TroughEdge,
  troughEdges,
  troughsOf,
} from './roof-gutters'
import { facesSplitAtCorners } from './roof-line-segments'
import { hiddenRegionsOfPlane } from './visible-roof-faces'

/** The troughs of the body on its own, not cut by any other body. */
export function troughsOfBody(body: RoofBody): Trough[] {
  if (body.roof.outline.every(({ gutter }) => gutter === undefined)) return []
  const faces = roofFaces(body)
  return troughsOf(body, faces, roofEaves(body, faces).fascias)
}

/** No end is shorter. Rounding and the sample distance leave thinner slivers where floors meet. */
const GUTTER_END_MIN_LENGTH_MM = 1

/** A trough of a body among others. */
interface CutTrough {
  placed: PlacedRoofBody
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
    return { placed, trough, floorPieces, edges: edgesAround(floorPieces) }
  })
}

/** Whether the troughs make one gutter where their floors meet. The liner plays no part in this. */
function isLike(first: CutTrough, second: CutTrough): boolean {
  const worldFloorHeight = ({ placed, trough }: CutTrough): number =>
    placed.elevation + trough.floorHeight
  return (
    Math.abs(worldFloorHeight(first) - worldFloorHeight(second)) <= LENGTH_TOLERANCE_MM &&
    Math.abs(first.trough.width - second.trough.width) <= LENGTH_TOLERANCE_MM
  )
}

/** The parts of the edge with none of the floor pieces just outside it, on its left. */
function partsWithNoFloorOutside(
  { from, to }: TroughEdge,
  floorPieces: readonly RoofFace[],
): TroughEdge[] {
  const outward = leftNormal(from, to)
  const outsideFrom = shift(from, outward, ROOF_LINE_SAMPLE_MM)
  const outsideTo = shift(to, outward, ROOF_LINE_SAMPLE_MM)
  const spansBesideFloor = floorPieces.flatMap(
    ({ corners }) => spanInside(outsideFrom, outsideTo, corners) ?? [],
  )
  return spansOutside(from, to, spansBesideFloor).map((span) => ({
    from: pointAt(from, to, span.from),
    to: pointAt(from, to, span.to),
  }))
}

/**
 * The ends of the trough, wherever its cut floor stops and no like trough among `cutTroughs` runs
 * on. The test goes span by span, because two floors can meet along a part of an edge only.
 */
function endsOf(cut: CutTrough, cutTroughs: readonly CutTrough[]): RoofGutterEnd[] {
  const { placed, trough, edges } = cut
  const likeFloorPieces = cutTroughs
    .filter((other) => other !== cut && isLike(other, cut))
    .flatMap(({ floorPieces }) => floorPieces)
  return edges
    .filter((edge) => !isAlongTrough(edge, trough))
    .flatMap((edge) => partsWithNoFloorOutside(edge, likeFloorPieces))
    .filter(({ from, to }) => distance(from, to) >= GUTTER_END_MIN_LENGTH_MM)
    .map((edge) => endAlong(placed.body, trough, edge))
}

/**
 * The troughs of the placed body with the parts inside any other body removed. Every side and end
 * comes from the edges of a cut floor, so a trough is closed exactly where its floor stops.
 */
export function joinedRoofGutters(
  placed: PlacedRoofBody,
  others: readonly PlacedRoofBody[],
): RoofGutterParts {
  const { body } = placed
  const ownTroughs = cutTroughsOf(placed, others)
  if (ownTroughs.length === 0) return NO_GUTTER_PARTS
  const troughsOfOthers = others.flatMap((other) =>
    cutTroughsOf(other, [placed, ...others.filter((candidate) => candidate !== other)]),
  )
  const cutTroughs = [...ownTroughs, ...troughsOfOthers]
  return {
    floors: ownTroughs.flatMap(({ trough: { edgeId, floorHeight }, floorPieces }) =>
      floorPieces.map(({ corners }) => ({
        roofId: body.roof.id,
        edgeId,
        height: floorHeight,
        corners: corners.map(({ x, y }) => ({ x, y })),
      })),
    ),
    sides: ownTroughs.flatMap(({ trough, edges }) => sidesOf(body, trough, edges)),
    ends: ownTroughs.flatMap((cut) => endsOf(cut, cutTroughs)),
  }
}
