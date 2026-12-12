import type * as THREE from 'three'

import type { OpeningSceneNode, WallSceneNode } from '../../core'
import { buildWalls } from '../scene/wall-builder'
import { buildFloorWallGraph, groupOpeningsByHostWall } from '../scene/wall-scene-helpers'
import type { MaterialProvider } from '../materials/material-provider'
import type { ElementBuilder, KindBuild } from './element-builder'
import { sameRefs } from './same-refs'

interface WallBuildRecord {
  materials: MaterialProvider
  walls: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
}

interface ReuseCheck {
  record: WallBuildRecord | undefined
  nodes: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
  materials: MaterialProvider
}

const records = new WeakMap<KindBuild, WallBuildRecord>()

/** The wall meshes for a floor's walls and the openings hosted in them, before any overlay. */
function buildWallGroup(input: {
  walls: WallSceneNode[]
  openings: OpeningSceneNode[]
  materials: MaterialProvider
}): THREE.Group {
  const { walls, openings, materials } = input
  return buildWalls({
    graph: buildFloorWallGraph(walls),
    walls,
    openingsByWall: groupOpeningsByHostWall(openings),
    materials,
  })
}

function hostedOpenings(openings: readonly OpeningSceneNode[]): OpeningSceneNode[] {
  return openings.filter((opening) => opening.hostWallId !== undefined)
}

function isReusable({ record, nodes, openings, materials }: ReuseCheck): boolean {
  return (
    record?.materials === materials &&
    sameRefs(record.walls, nodes) &&
    sameRefs(record.openings, openings)
  )
}

function tagElements(group: KindBuild['group'], nodes: readonly WallSceneNode[]): void {
  const elements = new Map(nodes.map((node) => [node.id, node.element]))
  for (const mesh of group.children) {
    const element = elements.get(mesh.userData.entityId)
    if (element) mesh.userData.element = element
  }
}

export const wallBuilder: ElementBuilder<WallSceneNode> = {
  kind: 'wall',
  reconcile(nodes, context, previous) {
    const openings = hostedOpenings(context.nodesOf<OpeningSceneNode>('opening'))
    const { materials } = context
    const record = previous && records.get(previous)
    if (previous && isReusable({ record, nodes, openings, materials })) return previous
    const walls = [...nodes]
    const group = buildWallGroup({ walls, openings, materials })
    tagElements(group, walls)
    const result: KindBuild = { group, retired: previous ? [previous.group] : [], top: 0 }
    records.set(result, { materials, walls, openings })
    return result
  },
}
