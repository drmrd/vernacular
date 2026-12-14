import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { dot } from '../geometry/vector'
import { normalAlong } from '../geometry/wall-path'
import type { AssetReference } from '../model/asset-reference'
import type { SurfaceRef } from '../model/paint'
import type { Point } from '../model/types'
import { exteriorWalls } from './exterior-walls'
import { FLOOR_NODE_PREFIX, type SceneGraph, type WallSceneNode } from './scene-graph'
import { rawWallId } from './wall-id'

export const SURFACE_TEXTURE_ROLES = ['exterior', 'interior', 'floor', 'ceiling'] as const
export type SurfaceTextureRole = (typeof SURFACE_TEXTURE_ROLES)[number]
export type SurfaceTextureRoleMap = Partial<Record<SurfaceTextureRole, AssetReference>>

export type FaceSide = Extract<SurfaceRef, { kind: 'wall-face' }>['side']

/** The side of the wall that the outward normal of an exterior run points to. */
export function exteriorFaceSide(wall: WallSceneNode, outwardNormal: Point): FaceSide {
  const leftNormal = normalAlong(wall.path, 0)
  return dot(leftNormal, outwardNormal) > 0 ? 'left' : 'right'
}

function wallFace(wall: WallSceneNode, side: FaceSide): SurfaceRef {
  return { kind: 'wall-face', wallId: rawWallId(wall), side }
}

function rawFloorId(nodeId: string): string {
  return nodeId.startsWith(FLOOR_NODE_PREFIX) ? nodeId.slice(FLOOR_NODE_PREFIX.length) : nodeId
}

function exteriorRunLengthByWall(graph: SceneGraph): Map<string, Record<FaceSide, number>> {
  const lengthByWall = new Map<string, Record<FaceSide, number>>()
  const wallsById = new Map(graph.walls.map((wall) => [wall.id, wall]))
  for (const run of exteriorWalls(graph.walls, graph.rooms)) {
    const wall = wallsById.get(run.wallId)
    if (wall === undefined) continue
    const lengths = lengthByWall.get(wall.id) ?? { left: 0, right: 0 }
    lengthByWall.set(wall.id, lengths)
    lengths[exteriorFaceSide(wall, run.outwardNormal)] += run.toMm - run.fromMm
  }
  return lengthByWall
}

function exteriorSidesOf(lengths: Record<FaceSide, number> | undefined): FaceSide[] {
  if (lengths === undefined) return []
  if (Math.abs(lengths.left - lengths.right) <= LENGTH_TOLERANCE_MM) return ['left', 'right']
  return [lengths.left > lengths.right ? 'left' : 'right']
}

/**
 * Groups every surface by texture role. A wall face is exterior when the exterior runs on its
 * side add up to more length than the runs on the other side, so a wall that is exterior on
 * both sides gives the exterior role to the face with the longer total. A tie within the length
 * tolerance makes both faces exterior, and a wall with no exterior runs keeps both faces
 * interior. The result does not depend on the drawing direction of a wall. Each story gives one
 * floor and one ceiling surface.
 */
export function surfaceRefsByRole(graph: SceneGraph): Record<SurfaceTextureRole, SurfaceRef[]> {
  const runLengthByWall = exteriorRunLengthByWall(graph)
  const roles: Record<SurfaceTextureRole, SurfaceRef[]> = {
    exterior: [],
    interior: [],
    floor: [],
    ceiling: [],
  }
  for (const wall of graph.walls) {
    const exteriorSides = exteriorSidesOf(runLengthByWall.get(wall.id))
    for (const side of ['left', 'right'] as const) {
      roles[exteriorSides.includes(side) ? 'exterior' : 'interior'].push(wallFace(wall, side))
    }
  }
  for (const node of graph.nodes) {
    const floorId = rawFloorId(node.id)
    roles.floor.push({ kind: 'floor', floorId })
    roles.ceiling.push({ kind: 'ceiling', floorId })
  }
  return roles
}
