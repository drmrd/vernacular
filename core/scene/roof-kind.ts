import { wallsWithFacets } from '../bay/bay-expansion'
import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import { abuttingSides } from '../roof/abutting-sides'
import { nextEdge, roofFootprint } from '../roof/roof-body'
import { acceptedRoof } from '../roof/roof-rules'
import { wallCoverLimits } from '../roof/wall-cover'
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
  withGableWallsOn,
  type JoinedRoofBodies,
  type RoofSceneNode,
} from './roof-scene-node'
import { sameItems } from './same-items'
import { wallsUnderEdge } from './wall-under-edge'

export const ROOF_KIND_ID = 'roof'

/** A roof on its host floor, with its own placed body and the bodies near it. */
interface RoofAmongBodies {
  roof: Roof
  floor: Floor
  floorAboveId: string | undefined
  joined: JoinedRoofBodies | undefined
  overlapping: readonly OverlappingBody[]
}

interface CachedRoofNode {
  roof: Roof
  floorKey: string
  wallsKey: string
  overlapping: readonly OverlappingBody[]
  node: RoofSceneNode
}

/**
 * What every part of the node reads from the floor: its elevation, its ceiling height, the walls
 * that the roof ends against, and the id of the floor above.
 */
function floorKeyOf(roof: Roof, floor: Floor, floorAboveId: string | undefined): string {
  return JSON.stringify([
    floor.id,
    floor.elevation,
    floor.defaultCeilingHeight,
    wallCoverLimits(abuttingSides(roof), roofFootprint(roof), floor.walls),
    floorAboveId ?? null,
  ])
}

/**
 * What the gable walls of the node read from the walls of the floor: the wall under each gable edge
 * and the ends of the walls in its line. The walls that the roof ends against are in the floor key.
 */
function wallsKeyOf(roof: Roof, floor: Floor): string {
  const walls = wallsWithFacets(floor)
  const wallsUnderGableEdges = roof.outline.flatMap((edge, index) => {
    if (edge.kind !== 'gable') return []
    const end = nextEdge(roof, index, edge).start
    return [wallsUnderEdge(walls, edge.start, end) ?? null]
  })
  return JSON.stringify(wallsUnderGableEdges)
}

/**
 * The roof's cache entry, reusing `cached` while the roof and its inputs are unchanged. When only
 * the walls under its gable edges changed, the entry has new gable walls and the rest of the node.
 */
function memoizedRoofNode(
  cached: CachedRoofNode | undefined,
  { roof, floor, floorAboveId, joined, overlapping }: RoofAmongBodies,
): CachedRoofNode | undefined {
  const accepted = acceptedRoof(roof)
  if (accepted === undefined) return undefined
  const floorKey = floorKeyOf(accepted, floor, floorAboveId)
  const wallsKey = wallsKeyOf(accepted, floor)
  if (
    cached !== undefined &&
    joined !== undefined &&
    cached.roof === roof &&
    cached.floorKey === floorKey &&
    sameOverlapping(cached.overlapping, overlapping)
  ) {
    return cached.wallsKey === wallsKey
      ? cached
      : { ...cached, wallsKey, node: withGableWallsOn(floor, cached.node, joined) }
  }
  const node = withFloorAbove(roofSceneNode(roof, floor, joined), floorAboveId)
  return { roof, floorKey, wallsKey, overlapping, node }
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
    const seen = new Map<string, CachedRoofNode>()
    const among = placedBodiesOfContext(project, context)
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const entry = memoizedRoofNode(cache.get(roof.id), {
          roof,
          floor,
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
  wallCover: ({ wallCover }) => wallCover,
}
