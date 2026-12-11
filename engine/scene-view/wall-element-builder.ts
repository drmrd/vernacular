import type { OpeningSceneNode, WallSceneNode } from '../../core'
import { buildWalls } from '../scene/wall-builder'
import { buildFloorWallGraph, groupOpeningsByHostWall } from '../scene/wall-scene-helpers'
import type { MaterialProvider } from '../materials/material-provider'
import type { ElementBuilder, KindBuild } from './element-builder'
import { sameRefs } from './floor-build'

interface WallBuildRecord {
  materials: MaterialProvider
  walls: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
}

const records = new WeakMap<KindBuild, WallBuildRecord>()

function hostedOpenings(openings: readonly OpeningSceneNode[]): OpeningSceneNode[] {
  return openings.filter((opening) => opening.hostWallId !== undefined)
}

export const wallBuilder: ElementBuilder<WallSceneNode> = {
  kind: 'wall',
  reconcile(nodes, context, previous) {
    const openings = hostedOpenings(context.nodesOf<OpeningSceneNode>('opening'))
    const record = previous && records.get(previous)
    if (
      previous &&
      record?.materials === context.materials &&
      sameRefs(record.walls, nodes) &&
      sameRefs(record.openings, openings)
    ) {
      return previous
    }
    const walls = [...nodes]
    const group = buildWalls({
      graph: buildFloorWallGraph(walls),
      walls,
      openingsByWall: groupOpeningsByHostWall(openings),
      materials: context.materials,
    })
    const elements = new Map(nodes.map((node) => [node.id, node.element]))
    for (const mesh of group.children) {
      const element = elements.get(mesh.userData.entityId)
      if (element) mesh.userData.element = element
    }
    const result: KindBuild = { group, retired: previous ? [previous.group] : [], top: 0 }
    records.set(result, { materials: context.materials, walls: nodes, openings })
    return result
  },
}
