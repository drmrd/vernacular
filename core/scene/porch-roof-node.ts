import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { acceptedPorch } from '../porch/porch-rules'
import { porchElementRef, porchNodeId, porchPartSurface } from './porch-node-id'
import type { GableWallNode } from './roof-gable-walls'
import {
  roofSceneNode,
  type JoinedRoofBodies,
  type RoofPlaneNode,
  type RoofSceneNode,
} from './roof-scene-node'

function porchRoofPlane(plane: RoofPlaneNode, porchId: string): RoofPlaneNode {
  const edgePart = plane.edgeId === undefined ? {} : { edgeId: plane.edgeId }
  return {
    ...plane,
    surface: { kind: 'porch-roof', porchId, ...edgePart },
    fallbackSurface: { kind: 'porch-roof', porchId },
  }
}

function porchGableWall(wall: GableWallNode, trim: SurfaceRef): GableWallNode {
  return { ...wall, outside: trim, inside: trim }
}

/**
 * The roof node of a porch that the rules accept, joined with the roof bodies near it when `joined`
 * gives them, or undefined for a porch with no roof.
 */
export function acceptedPorchRoofNode(
  porch: Porch,
  floor: Floor,
  joined?: JoinedRoofBodies,
): RoofSceneNode | undefined {
  const roof = porchRoof(porch)
  if (roof === undefined) return undefined
  const node = roofSceneNode(roof, { ...floor, walls: [] }, joined)
  const trim = porchPartSurface(porch.id, 'trim')
  return {
    ...node,
    id: porchNodeId(porch.id),
    element: porchElementRef(porch.id),
    planes: node.planes.map((plane) => porchRoofPlane(plane, porch.id)),
    gableWalls: node.gableWalls.map((wall) => porchGableWall(wall, trim)),
    trimSurface: trim,
  }
}

/**
 * The roof of a porch as a roof node that keeps the porch's ids and surface references. A porch
 * gable end ignores house walls, so the roof is built on a copy of the floor with no walls.
 */
export function porchRoofNode(porch: Porch, floor: Floor): RoofSceneNode | undefined {
  const accepted = acceptedPorch(porch)
  return accepted === undefined ? undefined : acceptedPorchRoofNode(accepted, floor)
}
