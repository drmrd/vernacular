import { dot } from '../geometry/vector'
import { normalAlong } from '../geometry/wall-path'
import type { AssetReference } from '../model/asset-reference'
import type { SurfaceRef } from '../model/paint'
import type { Point } from '../model/types'
import { exteriorWalls } from './exterior-walls'
import { FLOOR_NODE_PREFIX, type SceneGraph, type WallSceneNode } from './scene-graph'
import { rawWallId } from './wall-id'

export type SurfaceTextureRole = 'exterior' | 'interior' | 'floor' | 'ceiling'
export type SurfaceTextureRoleMap = Partial<Record<SurfaceTextureRole, AssetReference>>

/** The side of the wall that the outward normal of an exterior run points to. */
export function exteriorFaceSide(wall: WallSceneNode, outwardNormal: Point): 'left' | 'right' {
  const leftNormal = normalAlong(wall.path, 0)
  return dot(leftNormal, outwardNormal) > 0 ? 'left' : 'right'
}

function wallFace(wall: WallSceneNode, side: 'left' | 'right'): SurfaceRef {
  return { kind: 'wall-face', wallId: rawWallId(wall), side }
}

function rawFloorId(nodeId: string): string {
  return nodeId.startsWith(FLOOR_NODE_PREFIX) ? nodeId.slice(FLOOR_NODE_PREFIX.length) : nodeId
}

export function surfaceRefsByRole(graph: SceneGraph): Record<SurfaceTextureRole, SurfaceRef[]> {
  const exteriorSideByWall = new Map<string, 'left' | 'right'>()
  for (const run of exteriorWalls(graph.walls, graph.rooms)) {
    const wall = graph.walls.find((candidate) => candidate.id === run.wallId)
    if (wall !== undefined && !exteriorSideByWall.has(wall.id)) {
      exteriorSideByWall.set(wall.id, exteriorFaceSide(wall, run.outwardNormal))
    }
  }
  const roles: Record<SurfaceTextureRole, SurfaceRef[]> = {
    exterior: [],
    interior: [],
    floor: [],
    ceiling: [],
  }
  for (const wall of graph.walls) {
    const exteriorSide = exteriorSideByWall.get(wall.id)
    for (const side of ['left', 'right'] as const) {
      roles[side === exteriorSide ? 'exterior' : 'interior'].push(wallFace(wall, side))
    }
  }
  for (const node of graph.nodes) {
    const floorId = rawFloorId(node.id)
    roles.floor.push({ kind: 'floor', floorId })
    roles.ceiling.push({ kind: 'ceiling', floorId })
  }
  return roles
}
