import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { placedRoofBodies, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import { nextEdge } from '../roof/roof-body'
import { acceptedRoof } from '../roof/roof-rules'
import { roofHit } from './roof-hit'
import { roofEdit } from './roof-edit'
import { roofLabel } from './roof-label'
import { roofPlanPrimitives } from './roof-plan-primitives'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { sameItems } from './same-items'
import { wallUnderEdge } from './wall-under-edge'

export const ROOF_KIND_ID = 'roof'

/** A roof on its host floor, with every other roof body of the project. */
interface RoofAmongBodies {
  roof: Roof
  floor: Floor
  others: readonly PlacedRoofBody[]
}

interface CachedRoofNode {
  roof: Roof
  key: string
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

/** The roof's cache entry, reusing `cached` while the roof and its floor inputs are unchanged. */
function memoizedRoofNode(
  cached: CachedRoofNode | undefined,
  { roof, floor, others }: RoofAmongBodies,
): CachedRoofNode | undefined {
  const accepted = acceptedRoof(roof)
  if (accepted === undefined) return undefined
  const key = floorKeyOf(accepted, floor)
  return cached !== undefined && cached.roof === roof && cached.key === key
    ? cached
    : { roof, key, node: roofSceneNode(roof, floor, others) }
}

/** The previous array when every node is the same object, so consumers can compare by identity. */
function reuseIfUnchanged(
  previous: readonly RoofSceneNode[],
  nodes: readonly RoofSceneNode[],
): readonly RoofSceneNode[] {
  return sameItems(previous, nodes) ? previous : nodes
}

function createRoofNodeDeriver(): NodeDeriver<RoofSceneNode> {
  let cache = new Map<string, CachedRoofNode>()
  let previous: readonly RoofSceneNode[] = []
  return (project: Project) => {
    const seen = new Map<string, CachedRoofNode>()
    const bodies = placedRoofBodies(project)
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const others = bodies.filter(({ body }) => body.roof.id !== roof.id)
        const entry = memoizedRoofNode(cache.get(roof.id), { roof, floor, others })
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
