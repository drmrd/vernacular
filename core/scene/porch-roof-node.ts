import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { acceptedPorch } from '../porch/porch-rules'
import { porchNodeId } from './porch-node-id'
import type { GableWallNode } from './roof-gable-walls'
import { roofSceneNode, type RoofPlaneNode, type RoofSceneNode } from './roof-scene-node'

function porchRoofPlane(plane: RoofPlaneNode, porchId: string): RoofPlaneNode {
  return {
    ...plane,
    surface: { kind: 'porch-roof', porchId, edgeId: plane.edgeId },
    fallbackSurface: { kind: 'porch-roof', porchId },
  }
}

function porchGableWall(wall: GableWallNode, trim: SurfaceRef): GableWallNode {
  return { ...wall, outside: trim, inside: trim }
}

/**
 * The roof of a porch as a roof node that keeps the porch's ids and surface references. A porch
 * gable end ignores house walls, so the roof is built on a copy of the floor with no walls.
 */
export function porchRoofNode(porch: Porch, floor: Floor): RoofSceneNode | undefined {
  const accepted = acceptedPorch(porch)
  if (accepted === undefined) return undefined
  const roof = porchRoof(accepted)
  if (roof === undefined) return undefined
  const node = roofSceneNode(roof, { ...floor, walls: [] })
  const trim: SurfaceRef = { kind: 'porch-part', porchId: porch.id, part: 'trim' }
  return {
    ...node,
    id: porchNodeId(porch.id),
    element: { kind: 'porch', id: porch.id },
    planes: node.planes.map((plane) => porchRoofPlane(plane, porch.id)),
    gableWalls: node.gableWalls.map((wall) => porchGableWall(wall, trim)),
    trimSurface: trim,
  }
}
