import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import { planBoundsOf, planBoundsOverlap, type PlanBounds } from '../geometry/plan-bounds'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { placedRoofBodies, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import { nextEdge, roofFootprint } from '../roof/roof-body'
import { acceptedRoof } from '../roof/roof-rules'
import { roofHit } from './roof-hit'
import { roofEdit } from './roof-edit'
import { roofLabel } from './roof-label'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, type JoinedRoofBodies, type RoofSceneNode } from './roof-scene-node'
import { sameItems } from './same-items'
import { wallUnderEdge } from './wall-under-edge'

export const ROOF_KIND_ID = 'roof'

/** A roof on its host floor, with its own placed body and every other body of the project. */
interface RoofAmongBodies {
  roof: Roof
  floor: Floor
  floorAboveId: string | undefined
  joined: JoinedRoofBodies | undefined
  overlapping: readonly OverlappingBody[]
}

/** What the node reads from a body whose footprint box overlaps the roof's. */
interface OverlappingBody {
  /** The stored roof or porch object, compared by identity. */
  source: Roof | Porch
  /** Whether the body comes before the roof in the pass, and so keeps a shared surface. */
  precedes: boolean
  elevation: number
  plateHeight: number
}

type FootprintBounds = ReadonlyMap<PlacedRoofBody, PlanBounds | null>

interface CachedRoofNode {
  roof: Roof
  key: string
  overlapping: readonly OverlappingBody[]
  node: RoofSceneNode
}

/** What the node reads from the floor: elevation, ceiling height, and the wall under each gable edge. */
function floorKeyOf(roof: Roof, floor: Floor): string {
  const wallsUnderGableEdges = roof.outline.flatMap((edge, index) =>
    edge.kind === 'gable'
      ? [wallUnderEdge(floor.walls, edge.start, nextEdge(roof, index, edge).start) ?? null]
      : [],
  )
  return JSON.stringify([
    floor.id,
    floor.elevation,
    floor.defaultCeilingHeight,
    wallsUnderGableEdges,
  ])
}

/** The floor with the lowest elevation above `floor`, the first in the list on a tie. */
function floorAboveOf(floors: readonly Floor[], floor: Floor): string | undefined {
  const higher = floors.filter((candidate) => candidate.elevation > floor.elevation)
  const lowestElevation = Math.min(...higher.map((candidate) => candidate.elevation))
  return higher.find((candidate) => candidate.elevation === lowestElevation)?.id
}

function footprintBoundsByBody(bodies: readonly PlacedRoofBody[]): FootprintBounds {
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

function sameOverlapping(
  first: readonly OverlappingBody[],
  second: readonly OverlappingBody[],
): boolean {
  return (
    first.length === second.length &&
    first.every((body, index) => sameOverlappingBody(body, second[index]))
  )
}

function overlappingBodiesOf(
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

function withFloorAbove(node: RoofSceneNode, floorAboveId: string | undefined): RoofSceneNode {
  return floorAboveId === undefined ? node : { ...node, floorAboveId }
}

/** The roof's cache entry, reusing `cached` while the roof and its inputs are unchanged. */
function memoizedRoofNode(
  cached: CachedRoofNode | undefined,
  { roof, floor, floorAboveId, joined, overlapping }: RoofAmongBodies,
): CachedRoofNode | undefined {
  const accepted = acceptedRoof(roof)
  if (accepted === undefined) return undefined
  const key = JSON.stringify([floorKeyOf(accepted, floor), floorAboveId ?? null])
  return cached !== undefined &&
    cached.roof === roof &&
    cached.key === key &&
    sameOverlapping(cached.overlapping, overlapping)
    ? cached
    : {
        roof,
        key,
        overlapping,
        node: withFloorAbove(roofSceneNode(roof, floor, joined), floorAboveId),
      }
}

/** The previous array when every node is the same object, so consumers can compare by identity. */
function reuseIfUnchanged(
  previous: readonly RoofSceneNode[],
  nodes: readonly RoofSceneNode[],
): readonly RoofSceneNode[] {
  return sameItems(previous, nodes) ? previous : nodes
}

/**
 * The roof's own placed body and the others. Undefined for a roof that the rules reject, which has
 * no placed body.
 */
function joinedBodiesOf(
  bodies: readonly PlacedRoofBody[],
  roof: Roof,
): JoinedRoofBodies | undefined {
  const placed = bodies.find(({ source }) => source === roof)
  if (placed === undefined) return undefined
  return { placed, others: bodies.filter((body) => body !== placed) }
}

function createRoofNodeDeriver(): NodeDeriver<RoofSceneNode> {
  let cache = new Map<string, CachedRoofNode>()
  let previous: readonly RoofSceneNode[] = []
  return (project: Project) => {
    const seen = new Map<string, CachedRoofNode>()
    const bodies = placedRoofBodies(project)
    const footprintBounds = footprintBoundsByBody(bodies)
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const joined = joinedBodiesOf(bodies, roof)
        const overlapping = overlappingBodiesOf(joined, footprintBounds)
        const floorAboveId = floorAboveOf(project.floors, floor)
        const entry = memoizedRoofNode(cache.get(roof.id), {
          roof,
          floor,
          floorAboveId,
          joined,
          overlapping,
        })
        if (entry === undefined) return []
        seen.set(roof.id, entry)
        return entry.node.lines.length === 0 ? [] : [entry.node]
      }),
    )
    cache = seen
    previous = reuseIfUnchanged(previous, nodes)
    return previous
  }
}

/**
 * Roofs as an element kind: one node for each roof that the rules accept and that has a line to
 * draw, in floor order.
 */
export const roofKind: ElementKind<RoofSceneNode> = {
  id: ROOF_KIND_ID,
  createNodeDeriver: createRoofNodeDeriver,
  planPrimitives: roofPlanPrimitives,
  ...roofHit,
  ...roofEdit,
  label: roofLabel,
}
