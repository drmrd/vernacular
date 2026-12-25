import { clipToHalfPlanes, insideHalfPlanes } from '../geometry/convex-clip'
import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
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
import { acceptedRoof } from './roof-rules'

const FOUR_EDGES = 4
const OPPOSITE_OFFSET = 2

interface Side {
  readonly edge: RoofEdge
  readonly end: Point
  readonly isHeld: boolean
}

type RoofedFloor = Floor & { roofs: Roof[] }

function overlap(one: Roof, other: Roof): boolean {
  const shared = clipToHalfPlanes(
    cornersOf(one.outline),
    insideHalfPlanes(cornersOf(other.outline)),
  )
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

/** Whether a side of the roof, of any kind, lies within the other's outline and the roof leaves it. */
function runsInto(roof: Roof, other: Roof): boolean {
  const sides = sidesAgainst(roof, other)
  return (
    overlap(roof, other) &&
    sides.some(({ isHeld }) => isHeld) &&
    !sides.every(({ isHeld }) => isHeld)
  )
}

/** The sides of a four-sided roof that can take a gable where it runs into the other. */
function sidesRunningInto(roof: Roof, other: Roof): Side[] {
  if (roof.outline.length !== FOUR_EDGES || !overlap(roof, other)) return []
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

/** Whether the other roofs of the floor leave some of a gable on the side in sight. */
function gableWouldShow(roof: Roof, side: Side, floor: RoofedFloor): boolean {
  const roofs = floor.roofs.map((other) => (other.id === roof.id ? gabledAt(roof, side) : other))
  const placed = placedRoofBodies({ floors: [{ ...floor, roofs }] })
  return placed
    .filter(({ source }) => source.id === roof.id)
    .flatMap((body) =>
      joinedGableEndWalls(
        body,
        placed.filter((other) => other !== body),
      ),
    )
    .some((wall) => wall.edgeId === side.edge.id)
}

/** The edge ids of the sides where a gable would stand on another roof of the floor. */
export function endsJoiningAnotherRoof(roof: Roof, floor: Floor): ReadonlySet<string> {
  const roofs = (floor.roofs ?? []).flatMap((stored) => acceptedRoof(stored) ?? [])
  const own = roofs.find(({ id }) => id === roof.id)
  if (own === undefined) return new Set()
  const joined = roofs
    .filter((other) => other !== own)
    .filter((other) => !runsInto(other, own) || !isLarger(own, other, roofs))
    .flatMap((other) =>
      sidesRunningInto(own, other).filter((side) =>
        reachesHeightAlong(roofBody(other, floor), side, roofPlateHeight(own, floor)),
      ),
    )
    .filter((side) => gableWouldShow(own, side, { ...floor, roofs, porches: [] }))
  return new Set(joined.map(({ edge }) => edge.id))
}
