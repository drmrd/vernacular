import { planBoundsOf, planBoundsOverlap, type PlanBounds } from '../geometry/plan-bounds'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { PlacedRoofBody } from '../roof/placed-roof-bodies'
import { roofFootprint } from '../roof/roof-body'
import type { JoinedRoofBodies, RoofSceneNode } from './roof-scene-node'

/** What a joined roof node reads from a body whose footprint box overlaps its own. */
export interface OverlappingBody {
  /** The stored roof or porch object, compared by identity. */
  source: Roof | Porch
  /** Whether the body comes before the roof in the pass, and so keeps a shared surface. */
  precedes: boolean
  elevation: number
  plateHeight: number
}

export type FootprintBounds = ReadonlyMap<PlacedRoofBody, PlanBounds | null>

export function footprintBoundsByBody(bodies: readonly PlacedRoofBody[]): FootprintBounds {
  return new Map(bodies.map((body) => [body, planBoundsOf(roofFootprint(body.body.roof))]))
}

function sameOverlappingBody(first: OverlappingBody, second: OverlappingBody | undefined): boolean {
  return (
    second !== undefined &&
    first.source === second.source &&
    first.precedes === second.precedes &&
    first.elevation === second.elevation &&
    first.plateHeight === second.plateHeight
  )
}

export function sameOverlapping(
  first: readonly OverlappingBody[],
  second: readonly OverlappingBody[],
): boolean {
  return (
    first.length === second.length &&
    first.every((body, index) => sameOverlappingBody(body, second[index]))
  )
}

export function overlappingBodiesOf(
  joined: JoinedRoofBodies | undefined,
  footprintBounds: FootprintBounds,
): OverlappingBody[] {
  if (joined === undefined) return []
  const ownBounds = footprintBounds.get(joined.placed) ?? null
  if (ownBounds === null) return []
  return joined.others
    .filter((other) => {
      const otherBounds = footprintBounds.get(other) ?? null
      return otherBounds !== null && planBoundsOverlap(ownBounds, otherBounds)
    })
    .map((other) => ({
      source: other.source,
      precedes: other.order < joined.placed.order,
      elevation: other.elevation,
      plateHeight: other.body.plateHeight,
    }))
}

export function withFloorAbove(
  node: RoofSceneNode,
  floorAboveId: string | undefined,
): RoofSceneNode {
  return floorAboveId === undefined ? node : { ...node, floorAboveId }
}

/**
 * The placed body of a stored roof or porch and the others. Undefined for a source that the rules
 * reject, which has no placed body.
 */
export function joinedBodiesOf(
  bodies: readonly PlacedRoofBody[],
  source: Roof | Porch,
): JoinedRoofBodies | undefined {
  const placed = bodies.find((body) => body.source === source)
  if (placed === undefined) return undefined
  return { placed, others: bodies.filter((body) => body !== placed) }
}
