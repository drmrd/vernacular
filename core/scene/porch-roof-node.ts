import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor } from '../model/types'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { acceptedPorch } from '../porch/porch-rules'
import { placedRoofBodyOf } from '../roof/placed-roof-bodies'
import { mergedPorchRoof } from './merged-porch-roof'
import { footprintBoundsByBody, joinedBodiesOfEach } from './overlapping-roof-bodies'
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

/** The bodies of a porch roof on their own, each with the ones near it. */
function joinedAlone(porch: Porch, floor: Floor, bodies: readonly Roof[]): JoinedRoofBodies[] {
  const placed = bodies.map((roof, order) =>
    placedRoofBodyOf({ source: porch, roof }, floor, order),
  )
  return joinedBodiesOfEach(placed, porch, footprintBoundsByBody(placed))
}

/**
 * The roof node of a porch that the rules accept, or undefined for a porch with no roof. Each body
 * is joined with the bodies near it: those that `joined` gives for it, or the porch's own bodies
 * when it is left out. `joined` is in the order of `porchRoofBodies`, as the placed bodies are.
 */
export function acceptedPorchRoofNode(
  porch: Porch,
  floor: Floor,
  joined?: readonly JoinedRoofBodies[],
): RoofSceneNode | undefined {
  const bodies = porchRoofBodies(porch)
  const joinedBodies = joined ?? joinedAlone(porch, floor, bodies)
  const node = mergedPorchRoof(
    porch,
    bodies.map((roof, index) => roofSceneNode(roof, { ...floor, walls: [] }, joinedBodies[index])),
  )
  if (node === undefined) return undefined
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
