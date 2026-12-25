import {
  outdoorFaces,
  type OpeningSceneNode,
  type OutdoorFace,
  type WallSceneNode,
} from '../../core'
import { buildFloorWalls } from '../scene/wall-builder'
import type { MaterialProvider } from '../materials/material-provider'
import type { ElementBuilder, KindBuild } from './element-builder'
import { sameRefs } from './same-refs'

interface WallBuildRecord {
  materials: MaterialProvider
  walls: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
  faces: readonly OutdoorFace[]
}

interface ReuseCheck {
  record: WallBuildRecord | undefined
  nodes: readonly WallSceneNode[]
  openings: readonly OpeningSceneNode[]
  materials: MaterialProvider
  faces: readonly OutdoorFace[]
}

const records = new WeakMap<KindBuild, WallBuildRecord>()

function hostedOpenings(openings: readonly OpeningSceneNode[]): OpeningSceneNode[] {
  return openings.filter((opening) => opening.hostWallId !== undefined)
}

function sameFaces(a: readonly OutdoorFace[], b: readonly OutdoorFace[]): boolean {
  return (
    a.length === b.length &&
    a.every((face, index) => {
      const other = b[index]
      return (
        face.wallId === other?.wallId &&
        face.side === other.side &&
        face.fromMm === other.fromMm &&
        face.toMm === other.toMm
      )
    })
  )
}

function isReusable({ record, nodes, openings, materials, faces }: ReuseCheck): boolean {
  return (
    record?.materials === materials &&
    sameRefs(record.walls, nodes) &&
    sameRefs(record.openings, openings) &&
    sameFaces(record.faces, faces)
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
    const { materials, paint, planGeometry } = context
    const faces = planGeometry ? outdoorFaces(planGeometry) : []
    const record = previous && records.get(previous)
    if (previous && isReusable({ record, nodes, openings, materials, faces })) return previous
    const walls = [...nodes]
    const group = buildFloorWalls({ walls, openings, materials, outdoor: { faces, paint } })
    tagElements(group, walls)
    const result: KindBuild = { group, retired: previous ? [previous.group] : [], top: 0 }
    records.set(result, { materials, walls, openings, faces })
    return result
  },
}
