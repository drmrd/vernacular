import { clipConvexPolygon, signedDistance, type HalfPlane } from '../geometry/convex-clip'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { isDegeneratePolygon } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Point } from '../model/types'
import type { Roof } from '../model/roof'
import { roofFootprint, type RoofBody } from './roof-body'
import { roofWithEdgeMovedOut } from './roof-edge-moved-out'
import { bandBeyondEdge, beyondEdgeHalfPlane, runOnDistance } from './run-on-distance'

interface AbuttingEdge {
  body: RoofBody
  edgeId: string
  beyond: HalfPlane
}

interface RunOn {
  distance: number
  farSide: number
}

/** The run-on into one roof, with how far beyond the edge's line the body's band over that roof reaches. */
function runOnInto({ body, edgeId, beyond }: AbuttingEdge, other: RoofBody): RunOn {
  const band = roofFootprint(other.roof, bandBeyondEdge(body, edgeId))
  return {
    distance: runOnDistance(body, edgeId, other),
    farSide: Math.max(...band.map((corner) => signedDistance(corner, beyond))),
  }
}

/** The plan points no farther than `distance` beyond the line of the half-plane. */
function withinDistance(beyond: HalfPlane, distance: number): HalfPlane {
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
  { body, edgeId, beyond }: AbuttingEdge,
  floorRoofs: readonly RoofBody[],
  distance: number,
): boolean {
  const band = clipConvexPolygon(bandBeyondEdge(body, edgeId), withinDistance(beyond, distance))
  const uncovered = subtractConvexPolygons(
    band,
    floorRoofs.map((floorRoof) => outlinePoints(floorRoof.roof)),
  )
  return uncovered.every(isDegeneratePolygon)
}

function longestRunOn(reaches: readonly RunOn[]): RunOn | undefined {
  return reaches.reduce<RunOn | undefined>(
    (best, reach) => (!best || reach.distance > best.distance ? reach : best),
    undefined,
  )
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
  const beyond = edge && beyondEdgeHalfPlane(body, edge.id)
  if (abutting.length !== 1 || !edge || !beyond) return body.roof
  const abuttingEdge = { body, edgeId: edge.id, beyond }
  const longest = longestRunOn(floorRoofs.map((other) => runOnInto(abuttingEdge, other)))
  if (!longest || longest.distance <= LENGTH_TOLERANCE_MM) return body.roof
  if (longest.distance >= longest.farSide - LENGTH_TOLERANCE_MM) return body.roof
  if (!bandLiesOverRoofs(abuttingEdge, floorRoofs, longest.distance)) return body.roof
  return roofWithEdgeMovedOut(body.roof, edge.id, longest.distance) ?? body.roof
}
