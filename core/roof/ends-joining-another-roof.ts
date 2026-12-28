import {
  clipToHalfPlanes,
  halfPlaneLeftOf,
  insideHalfPlanes,
  signedDistance,
} from '../geometry/convex-clip'
import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { distance } from '../geometry/point'
import { hitNearPolygon } from '../geometry/plan-hit'
import { polygonArea, polygonPerimeter } from '../geometry/polygon'
import { isDegenerateFace, LENGTH_TOLERANCE_MM, OUTLINE_TOLERANCE_MM } from '../geometry/tolerance'
import type { Roof, RoofEdge } from '../model/roof'
import type { Floor, Point } from '../model/types'
import { joinedGableEndWalls } from './joined-gable-end-walls'
import { placedRoofBodies } from './placed-roof-bodies'
import {
  lowestEavePlaneHeightAt,
  roofBody,
  roofBodyPlanes,
  roofPlateHeight,
  type RoofBody,
} from './roof-body'
import { NO_ROOF_ENDS, type RoofEnds } from './roof-form'
import { acceptedRoof } from './roof-rules'

const FOUR_EDGES = 4
const OPPOSITE_OFFSET = 2

interface Side {
  readonly edge: RoofEdge
  readonly end: Point
  readonly isHeld: boolean
}

/** A side of a roof and the other roof that it runs into. */
interface EndRunningIn {
  readonly side: Side
  readonly other: Roof
}

type RoofedFloor = Floor & { roofs: Roof[] }

/** The share of a side along which a gable has to rise above the other roofs to count as seen. */
const SHOWING_SHARE = 0.25

function lengthOf({ edge, end }: Side): number {
  return distance(edge.start, end)
}

function sharedArea(one: Roof, other: Roof): Point[] {
  return clipToHalfPlanes(cornersOf(one.outline), insideHalfPlanes(cornersOf(other.outline)))
}

/** The roof with an eave on each side that is not abutting, so that no join depends on the kinds. */
function hipped(roof: Roof): Roof {
  const outline = roof.outline.map(
    (edge): RoofEdge => (edge.kind === 'abutting' ? edge : { ...edge, kind: 'eave' }),
  )
  return { ...roof, outline }
}

/**
 * Of two roofs that overlap: whether the roof runs past the middle of the other one at the side,
 * and at least half the length of the side deep, so that a hip on the side lies over the other roof.
 */
function runsWellInto(roof: Roof, other: Roof, side: Side): boolean {
  const inward = halfPlaneLeftOf(side.edge.start, side.end)
  const lap = Math.max(...sharedArea(roof, other).map((point) => signedDistance(point, inward)))
  const rest = Math.max(...cornersOf(other.outline).map((point) => -signedDistance(point, inward)))
  return lap - rest > OUTLINE_TOLERANCE_MM && lengthOf(side) - 2 * lap <= OUTLINE_TOLERANCE_MM
}

function overlap(one: Roof, other: Roof): boolean {
  const shared = sharedArea(one, other)
  return !isDegenerateFace(polygonArea(shared), polygonPerimeter(shared), OUTLINE_TOLERANCE_MM)
}

/** The sides of the roof, each held when both its ends lie within the other's outline. */
function sidesAgainst(roof: Roof, other: Roof): Side[] {
  const otherCorners = cornersOf(other.outline)
  const holds = (point: Point): boolean =>
    hitNearPolygon(point, otherCorners, OUTLINE_TOLERANCE_MM) !== null
  return roof.outline.map((edge, index) => {
    const end = nextOf(roof.outline, index, edge).start
    return { edge, end, isHeld: holds(edge.start) && holds(end) }
  })
}

/** Of two roofs that overlap: whether a side of any kind lies within the other and the roof leaves it. */
function runsInto(roof: Roof, other: Roof): boolean {
  const sides = sidesAgainst(roof, other)
  return sides.some(({ isHeld }) => isHeld) && !sides.every(({ isHeld }) => isHeld)
}

/** Of two roofs that overlap: the sides of a four-sided one that can take a gable in the other. */
function sidesRunningInto(roof: Roof, other: Roof): Side[] {
  if (roof.outline.length !== FOUR_EDGES) return []
  const sides = sidesAgainst(roof, other)
  return sides.filter(
    ({ edge, isHeld }, index) =>
      edge.kind !== 'abutting' && isHeld && !sides[(index + OPPOSITE_OFFSET) % FOUR_EDGES]?.isHeld,
  )
}

/** Whether the roof has the larger outline of the two, or comes first of two equal ones. */
function isLarger(roof: Roof, other: Roof, listed: readonly Roof[]): boolean {
  const corners = cornersOf(roof.outline)
  const otherCorners = cornersOf(other.outline)
  const lead = polygonArea(corners) - polygonArea(otherCorners)
  const longerPerimeter = Math.max(polygonPerimeter(corners), polygonPerimeter(otherCorners))
  const areEqual = Math.abs(lead) <= LENGTH_TOLERANCE_MM * longerPerimeter
  return areEqual ? listed.indexOf(roof) < listed.indexOf(other) : lead > 0
}

/**
 * Whether the surface of the body is at or above the height at both ends of the side, which the
 * outline of the body holds. The surface is the lowest of its planes, so it dips nowhere between them.
 */
function reachesHeightAlong(body: RoofBody, { edge, end }: Side, height: number): boolean {
  const planes = roofBodyPlanes(body.roof)
  return [edge.start, end].every((point) => {
    const surface = Math.max(body.plateHeight, lowestEavePlaneHeightAt(body, planes, point))
    return surface >= height - LENGTH_TOLERANCE_MM
  })
}

/** The roof with gables on the side and the one opposite, and eaves between; abutting sides stay. */
function gabledAt(roof: Roof, side: Side): Roof {
  const sideIndex = roof.outline.indexOf(side.edge)
  const outline = roof.outline.map((edge, index): RoofEdge => {
    if (edge.kind === 'abutting') return edge
    const isEnd = (index - sideIndex) % OPPOSITE_OFFSET === 0
    return { ...edge, kind: isEnd ? 'gable' : 'eave' }
  })
  return { ...roof, outline }
}

/** Whether a gable on the side would show above the other roofs of the floor along enough of it. */
function gableWouldShow(roof: Roof, side: Side, floor: RoofedFloor): boolean {
  const roofs = floor.roofs.map((other) => (other.id === roof.id ? gabledAt(roof, side) : other))
  const placed = placedRoofBodies({ floors: [{ ...floor, roofs }] })
  const shown = placed
    .filter(({ source }) => source.id === roof.id)
    .flatMap((body) =>
      joinedGableEndWalls(
        body,
        placed.filter((other) => other !== body),
      ),
    )
    .filter((wall) => wall.edgeId === side.edge.id)
    .flatMap((wall) => wall.pieces)
    .reduce((sum, piece) => sum + piece.toMm - piece.fromMm, 0)
  return shown > SHOWING_SHARE * lengthOf(side)
}

function edgeIdsOf(ends: readonly EndRunningIn[]): ReadonlySet<string> {
  return new Set(ends.map(({ side }) => side.edge.id))
}

/**
 * The sides of the roof that run into another roof of the floor, by the outlines alone, and those of
 * them where a gable would stand on that roof.
 */
export function roofEndsOnFloor(roof: Roof, floor: Floor): RoofEnds {
  const listed = (floor.roofs ?? []).map((stored) => (stored.id === roof.id ? roof : stored))
  const roofs = listed.flatMap((each) => acceptedRoof(each) ?? []).map(hipped)
  const own = roofs.find(({ id }) => id === roof.id)
  if (own === undefined) return NO_ROOF_ENDS
  const runningIn = roofs
    .filter((other) => other !== own && overlap(own, other))
    .filter((other) => !runsInto(other, own) || !isLarger(own, other, roofs))
    .flatMap((other) =>
      sidesRunningInto(own, other)
        .filter((side) => runsWellInto(own, other, side))
        .map((side) => ({ side, other })),
    )
  const joined = runningIn
    .filter(({ side, other }) =>
      reachesHeightAlong(roofBody(other, floor), side, roofPlateHeight(own, floor)),
    )
    .filter(({ side }) => gableWouldShow(own, side, { ...floor, roofs, porches: [] }))
  return { runningIn: edgeIdsOf(runningIn), joined: edgeIdsOf(joined) }
}

/** The edge ids of the sides where a gable would stand on another roof of the floor. */
export function endsJoiningAnotherRoof(roof: Roof, floor: Floor): ReadonlySet<string> {
  return roofEndsOnFloor(roof, floor).joined
}
