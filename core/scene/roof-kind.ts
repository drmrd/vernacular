import type { ElementKind, NodeDeriver } from '../elements/element-kind'
import type { Roof } from '../model/roof'
import type { Floor, Project } from '../model/types'
import { nextEdge } from '../roof/roof-body'
import { acceptedRoof } from '../roof/roof-rules'
import { roofSceneNode, type RoofSceneNode } from './roof-scene-node'
import { wallUnderEdge } from './wall-under-edge'

export const ROOF_KIND_ID = 'roof'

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

function createRoofNodeDeriver(): NodeDeriver<RoofSceneNode> {
  const cachedByRoofId = new Map<string, CachedRoofNode>()
  let previous: readonly RoofSceneNode[] = []
  return (project: Project) => {
    const nodes = project.floors.flatMap((floor) =>
      (floor.roofs ?? []).flatMap((roof) => {
        const accepted = acceptedRoof(roof)
        if (accepted === undefined) return []
        const key = floorKeyOf(accepted, floor)
        const cached = cachedByRoofId.get(roof.id)
        if (cached !== undefined && cached.roof === roof && cached.key === key) {
          return [cached.node]
        }
        const node = roofSceneNode(roof, floor)
        cachedByRoofId.set(roof.id, { roof, key, node })
        return [node]
      }),
    )
    if (
      nodes.length === previous.length &&
      nodes.every((node, index) => node === previous[index])
    ) {
      return previous
    }
    previous = nodes
    return nodes
  }
}

/** Roofs as an element kind: one node for each roof the rules accept, in floor order. */
export const roofKind: ElementKind<RoofSceneNode> = {
  id: ROOF_KIND_ID,
  createNodeDeriver: createRoofNodeDeriver,
}
