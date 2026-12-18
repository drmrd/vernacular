import { clipConvexPolygon, signedDistance, type HalfPlane } from '../geometry/convex-clip'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { isDegeneratePolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { roofFootprint, type RoofBody } from './roof-body'
import { roofWithEdgeMovedOut } from './roof-edge-moved-out'
import { bandBeyondEdge, runOnDistance, type EdgeBand } from './run-on-distance'

interface AbuttingEdge extends EdgeBand {
  body: RoofBody
  edgeId: string
}

interface RunOn {
  distance: number
  farSideDistance: number
}

/** The run-on into one roof, with how far beyond the edge's line the body's band over that roof reaches. */
function runOnInto({ body, edgeId, beyond, band }: AbuttingEdge, other: RoofBody): RunOn {
  const bandOverRoof = roofFootprint(other.roof, band)
  return {
    distance: runOnDistance(body, edgeId, other),
    farSideDistance: Math.max(...bandOverRoof.map((corner) => signedDistance(corner, beyond))),
  }
}

/** The plan points no farther than `distance` beyond the line of the half-plane. */
function halfPlaneWithin(beyond: HalfPlane, distance: number): HalfPlane {
  const length = Math.hypot(beyond.normal.x, beyond.normal.y)
  return {
    normal: { x: -beyond.normal.x, y: -beyond.normal.y },
    offset: -(beyond.offset + distance * length),
  }
}

function outlinePoints(roof: Roof): Point[] {
  return roof.outline.map((edge) => edge.start)
}

function bandLiesOverRoofs(
  { beyond, band }: AbuttingEdge,
  floorRoofs: readonly RoofBody[],
  distance: number,
): boolean {
  const reached = clipConvexPolygon(band, halfPlaneWithin(beyond, distance))
  const uncovered = subtractConvexPolygons(
    reached,
    floorRoofs.map((floorRoof) => outlinePoints(floorRoof.roof)),
  )
  return uncovered.every(isDegeneratePolygon)
}

/**
 * The longest reach. A reach wins when its distance is greater by more than the length tolerance,
 * or when the two distances are within the tolerance of each other and it reaches a farther far
 * side, so the result does not depend on the order of the floor roofs on a tie.
 */
function longestRunOn(reaches: readonly RunOn[]): RunOn | undefined {
  return reaches.reduce<RunOn | undefined>((best, reach) => {
    if (!best) return reach
    const distanceGain = reach.distance - best.distance
    if (distanceGain > LENGTH_TOLERANCE_MM) return reach
    const tied = Math.abs(distanceGain) <= LENGTH_TOLERANCE_MM
    return tied && reach.farSideDistance > best.farSideDistance ? reach : best
  }, undefined)
}

/**
 * The roof of a body whose single abutting edge runs on into the roof of its floor that the body
 * stands above, or `body.roof` itself when nothing runs on: no single abutting edge, no roof above
 * which the body stands, a body that would reach the far side of that roof, a run-on band that
 * leaves the roofs of the floor, or a moved roof that is not accepted.
 */
export function runOnAbuttingEdge(body: RoofBody, floorRoofs: readonly RoofBody[]): Roof {
  const abutting = body.roof.outline.filter((edge) => edge.kind === 'abutting')
  const [edge] = abutting
  const edgeBand = edge && bandBeyondEdge(body, edge.id)
  if (abutting.length !== 1 || !edge || !edgeBand) return body.roof
  const abuttingEdge = { body, edgeId: edge.id, ...edgeBand }
  const longest = longestRunOn(floorRoofs.map((other) => runOnInto(abuttingEdge, other)))
  if (!longest || longest.distance <= LENGTH_TOLERANCE_MM) return body.roof
  if (longest.distance >= longest.farSideDistance - LENGTH_TOLERANCE_MM) return body.roof
  if (!bandLiesOverRoofs(abuttingEdge, floorRoofs, longest.distance)) return body.roof
  return roofWithEdgeMovedOut(body.roof, edge.id, longest.distance) ?? body.roof
}
