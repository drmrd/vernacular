import { cornersOf, nextOf } from '../geometry/convex-loop-rules'
import { subtractConvexPolygons } from '../geometry/convex-subtract'
import { isDegeneratePolygon } from '../geometry/polygon'
import { overlapLength } from '../geometry/rectangle-union'
import { sideSpan, spanOnSide, type Stretch } from '../geometry/stretch'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { PlacedRoofBody } from './placed-roof-bodies'
import { roofFootprint } from './roof-body'
import { roofWithEdgeMovedOut } from './roof-edge-moved-out'
import { runOnDistanceUpFacingSlopes } from './run-on-distance'
import { isSideInTheAir } from './side-in-the-air'

interface AbuttingSide extends Stretch {
  edgeId: string
}

function abuttingSides(roof: Roof): AbuttingSide[] {
  return roof.outline.flatMap((edge, index) =>
    edge.kind === 'abutting'
      ? [{ edgeId: edge.id, start: edge.start, end: nextOf(roof.outline, index, edge).start }]
      : [],
  )
}

function liesAlongWall(side: Stretch, porch: Porch): boolean {
  return porch.outline.some((edge, index) => {
    const end = nextOf(porch.outline, index, edge).start
    const span = edge.kind === 'attached' && spanOnSide(side, { start: edge.start, end })
    return span && overlapLength(sideSpan(side), span) > LENGTH_TOLERANCE_MM
  })
}

/**
 * The planes of the base with no overhang, carried on past the wall as far as they stand above the
 * slopes of the floor's roofs that face them. A base with several abutting sides, or with one on no
 * wall, gives none.
 */
function runOnsOf(
  base: PlacedRoofBody,
  porch: Porch,
  floorRoofs: readonly PlacedRoofBody[],
): PlacedRoofBody[] {
  const [side, ...furtherSides] = abuttingSides(base.body.roof)
  if (side === undefined || furtherSides.length > 0 || !liesAlongWall(side, porch)) return []
  const bare = { ...base.body, roof: { ...base.body.roof, overhang: 0, rakeOverhang: 0 } }
  const reach = Math.max(
    0,
    ...floorRoofs.map(({ body }) => runOnDistanceUpFacingSlopes(bare, side.edgeId, body)),
  )
  if (reach <= LENGTH_TOLERANCE_MM) return []
  const roof = roofWithEdgeMovedOut(bare.roof, side.edgeId, reach)
  return roof === undefined ? [] : [{ ...base, body: { ...bare, roof }, runOnOf: base.body.roof }]
}

/** Whether other roofs lie under the whole run-on, so that it covers no court open to the sky. */
function liesOverRoofs(runOn: PlacedRoofBody, others: readonly PlacedRoofBody[]): boolean {
  const footprints = others.map(({ body }) => roofFootprint(body.roof))
  return subtractConvexPolygons(cornersOf(runOn.body.roof.outline), footprints).every(
    isDegeneratePolygon,
  )
}

function endsInTheAir(runOn: PlacedRoofBody, others: readonly PlacedRoofBody[]): boolean {
  return abuttingSides(runOn.body.roof).some((farSide) => isSideInTheAir(runOn, farSide, others))
}

/** Two run-ons can hold each other up, so leaving one out checks the others again. */
function runOnsThatMeetRoofs(
  runOns: readonly PlacedRoofBody[],
  otherBodies: readonly PlacedRoofBody[],
): readonly PlacedRoofBody[] {
  const kept = runOns.filter((runOn) => {
    const otherRunOns = runOns.filter((other) => other !== runOn)
    return !endsInTheAir(runOn, [...otherBodies, ...otherRunOns])
  })
  return kept.length === runOns.length ? kept : runOnsThatMeetRoofs(kept, otherBodies)
}

/**
 * The run-on bodies of a porch, which carry the planes of its bodies on over the roofs of its floor
 * until they meet them. A run-on that would end in the air, or that would lie over a place with no
 * roof under it, is left out (ADR-0281).
 */
export function porchRunOns(
  porch: Porch,
  bases: readonly PlacedRoofBody[],
  floorRoofs: readonly PlacedRoofBody[],
): readonly PlacedRoofBody[] {
  const otherBodies = [...floorRoofs, ...bases]
  const runOns = bases
    .flatMap((base) => runOnsOf(base, porch, floorRoofs))
    .filter((runOn) => liesOverRoofs(runOn, otherBodies))
  return runOnsThatMeetRoofs(runOns, otherBodies)
}
