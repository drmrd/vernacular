import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import { nextEdge } from '../roof/roof-body'
import { acceptedRoof } from '../roof/roof-rules'
import { roofHit } from './roof-hit'
import { roofEdit } from './roof-edit'
import { roofLabel } from './roof-label'
import {
  placedBodiesOfContext,
  roofSurroundingsOf,
  sameOverlapping,
  type OverlappingBody,
} from './overlapping-roof-bodies'
import { roofPlanPrimitives } from './roof-plan-primitives'
import {
  roofSceneNode,
  withFloorAbove,
  type JoinedRoofBodies,
  type RoofSceneNode,
} from './roof-scene-node'
import { sameItems } from './same-items'
import { wallUnderEdge } from './wall-under-edge'

export const ROOF_KIND_ID = 'roof'

/** A roof on its host floor, with its own placed body and the bodies near it. */
interface RoofAmongBodies {
  roof: Roof
  floor: Floor
  floorRevision: number
  floorAboveId: string | undefined
  joined: JoinedRoofBodies | undefined
  overlapping: readonly OverlappingBody[]
}

interface CachedRoofNode {
  roof: Roof
  key: string
  overlapping: readonly OverlappingBody[]
  node: RoofSceneNode
}

/**
 * What the node reads from the floor: elevation, ceiling height, the wall under each gable edge,
 * and the id of the floor above, with the revision of the floor.
 */
function floorKeyOf(roof: Roof, { floor, floorRevision, floorAboveId }: RoofAmongBodies): string {
  const wallsUnderGableEdges = roof.outline.flatMap((edge, index) =>
    edge.kind === 'gable'
      ? [wallUnderEdge(floor.walls, edge.start, nextEdge(roof, index, edge).start) ?? null]
      : [],
  )
  return JSON.stringify([
    floor.id,
    floorRevision,
    floor.elevation,
    floor.defaultCeilingHeight,
    wallsUnderGableEdges,
    floorAboveId ?? null,
  ])
}

/** The roof's cache entry, reusing `cached` while the roof and its inputs are unchanged. */
function memoizedRoofNode(
  cached: CachedRoofNode | undefined,
  among: RoofAmongBodies,
): CachedRoofNode | undefined {
  const { roof, floor, floorAboveId, joined, overlapping } = among
  const accepted = acceptedRoof(roof)
  if (accepted === undefined) return undefined
  const key = floorKeyOf(accepted, among)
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
 * A roof with no lines of its own (too thin or rejected) gives no node; a roof that other roofs
 * cover entirely keeps its empty joined node so it can still be selected. The joined check comes
 * first only to skip building the roof alone, since joined lines are part of its own lines.
 */
function hasNoRoofToShow(joinedNode: RoofSceneNode, roof: Roof, floor: Floor): boolean {
  return joinedNode.lines.length === 0 && roofSceneNode(roof, floor).lines.length === 0
}

function createRoofNodeDeriver(): NodeDeriver<RoofSceneNode> {
  let cache = new Map<string, CachedRoofNode>()
  let previous: readonly RoofSceneNode[] = []
  return (project, context) => {
    const { floorRevision } = context
    const seen = new Map<string, CachedRoofNode>()
    const among = placedBodiesOfContext(project, context)
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const entry = memoizedRoofNode(cache.get(roof.id), {
          roof,
          floor,
          floorRevision: floorRevision?.(floor.id) ?? 0,
          ...roofSurroundingsOf(among, floor, roof),
        })
        if (entry === undefined) return []
        seen.set(roof.id, entry)
        return hasNoRoofToShow(entry.node, roof, floor) ? [] : [entry.node]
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
  store: { floorList: 'roofs' },
  createNodeDeriver: createRoofNodeDeriver,
  planPrimitives: roofPlanPrimitives,
  ...roofHit,
  ...roofEdit,
  label: roofLabel,
}
