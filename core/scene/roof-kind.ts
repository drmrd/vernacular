import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import { planBoundsOf, type PlanBounds } from '../geometry/plan-bounds'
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
  joined: JoinedRoofBodies | undefined
  /** For each body whose footprint box overlaps the roof's: its stored object, elevation, and plate height. */
  overlapping: readonly unknown[]
}

interface CachedRoofNode {
  roof: Roof
  key: string
  overlapping: readonly unknown[]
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

function footprintBoundsOf(body: PlacedRoofBody): PlanBounds | null {
  return planBoundsOf(roofFootprint(body.body.roof))
}

/** True when the two boxes share a point, edges included. */
function boundsOverlap(first: PlanBounds | null, second: PlanBounds | null): boolean {
  if (first === null || second === null) return false
  return (
    first.min.x <= second.max.x &&
    second.min.x <= first.max.x &&
    first.min.y <= second.max.y &&
    second.min.y <= first.max.y
  )
}

/**
 * The roof or porch object stored in the project for a placed body. On a floor, roofs are placed
 * before porches, so a roof wins over a porch of the same id.
 */
function storedSourceOf(
  project: Project,
  { body, floorId }: PlacedRoofBody,
): Roof | Porch | undefined {
  const floor = project.floors.find(({ id }) => id === floorId)
  const isSource = ({ id }: { id: string }) => id === body.roof.id
  return floor?.roofs?.find(isSource) ?? floor?.porches?.find(isSource)
}

/** What the node reads from each body whose footprint box overlaps its own, flattened for an element-wise check. */
function overlappingInputsOf(project: Project, joined: JoinedRoofBodies | undefined): unknown[] {
  if (joined === undefined) return []
  const ownBounds = footprintBoundsOf(joined.placed)
  return joined.others
    .filter((other) => boundsOverlap(ownBounds, footprintBoundsOf(other)))
    .flatMap((other) => [storedSourceOf(project, other), other.elevation, other.body.plateHeight])
}

/** The roof's cache entry, reusing `cached` while the roof and its inputs are unchanged. */
function memoizedRoofNode(
  cached: CachedRoofNode | undefined,
  { roof, floor, joined, overlapping }: RoofAmongBodies,
): CachedRoofNode | undefined {
  const accepted = acceptedRoof(roof)
  if (accepted === undefined) return undefined
  const key = floorKeyOf(accepted, floor)
  return cached !== undefined &&
    cached.roof === roof &&
    cached.key === key &&
    sameItems(cached.overlapping, overlapping)
    ? cached
    : { roof, key, overlapping, node: roofSceneNode(roof, floor, joined) }
}

/** The previous array when every node is the same object, so consumers can compare by identity. */
function reuseIfUnchanged(
  previous: readonly RoofSceneNode[],
  nodes: readonly RoofSceneNode[],
): readonly RoofSceneNode[] {
  return sameItems(previous, nodes) ? previous : nodes
}

/**
 * The roof's own placed body and the others. On a floor, roofs are placed before porches, so the
 * first body with the roof's id on the roof's floor is the roof, not a porch of the same id.
 * Undefined for a roof that the rules reject, which has no placed body.
 */
function joinedBodiesOf(
  bodies: readonly PlacedRoofBody[],
  roof: Roof,
  floor: Floor,
): JoinedRoofBodies | undefined {
  const placed = bodies.find(
    ({ body, floorId }) => body.roof.id === roof.id && floorId === floor.id,
  )
  if (placed === undefined) return undefined
  return { placed, others: bodies.filter((body) => body !== placed) }
}

function createRoofNodeDeriver(): NodeDeriver<RoofSceneNode> {
  let cache = new Map<string, CachedRoofNode>()
  let previous: readonly RoofSceneNode[] = []
  return (project: Project) => {
    const seen = new Map<string, CachedRoofNode>()
    const bodies = placedRoofBodies(project)
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const joined = joinedBodiesOf(bodies, roof, floor)
        const overlapping = overlappingInputsOf(project, joined)
        const entry = memoizedRoofNode(cache.get(roof.id), { roof, floor, joined, overlapping })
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
