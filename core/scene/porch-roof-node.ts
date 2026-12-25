import type { HalfPlane } from '../geometry/convex-clip'
import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Wall } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { acceptedPorch } from '../porch/porch-rules'
import { placedRoofBodyOf } from '../roof/placed-roof-bodies'
import { roofFootprint } from '../roof/roof-body'
import { wallCoverLimits, wallCoverOf } from '../roof/wall-cover'
import { mergedPorchRoof } from './merged-porch-roof'
import { joinedBodiesOfEach, placedBodiesOfPass } from './overlapping-roof-bodies'
import { porchElementRef, porchNodeId, porchPartSurface } from './porch-node-id'
import type { GableWallNode } from './roof-gable-walls'
import {
  roofSceneNode,
  type JoinedRoofBodies,
  type RoofPlaneNode,
  type RoofSceneNode,
} from './roof-scene-node'

function porchRoofPlane(plane: RoofPlaneNode, porchId: string): RoofPlaneNode {
  return {
    ...plane,
    surface: porchRoofPlaneSurface(plane, porchId),
    fallbackSurface: { kind: 'porch-roof', porchId },
  }
}

function porchRoofPlaneSurface(plane: RoofPlaneNode, porchId: string): SurfaceRef {
  if (plane.deck === true) {
    return { kind: 'porch-roof-deck', porchId }
  }
  const edgePart = plane.edgeId === undefined ? {} : { edgeId: plane.edgeId }
  const tierPart = plane.tier === undefined ? {} : { tier: plane.tier }
  return { kind: 'porch-roof', porchId, ...edgePart, ...tierPart }
}

function porchGableWall(wall: GableWallNode, trim: SurfaceRef): GableWallNode {
  return { ...wall, outside: trim, inside: trim, outsideFallbacks: [] }
}

/** The bodies of a porch roof on their own, each with the ones near it. */
function joinedAlone(porch: Porch, floor: Floor): JoinedRoofBodies[] {
  const placed = porchRoofBodies(porch).map((roof, order) =>
    placedRoofBodyOf({ source: porch, roof }, floor, order),
  )
  return joinedBodiesOfEach(placedBodiesOfPass(placed), porch)
}

/** Where the walls end the surface that one body of a porch roof puts over walls. */
export function porchCoverLimits(
  { placed }: JoinedRoofBodies,
  walls: readonly Wall[],
): HalfPlane[] {
  const { roof } = placed.body
  return wallCoverLimits(roof, roofFootprint(roof), walls)
}

/**
 * The roof node of a porch that the rules accept, or undefined for a porch with no roof. `joined`
 * has each placed body of the porch with the bodies near it; left out, the bodies are joined with
 * each other alone. The one body of a convex porch can run on into the house roof where it is
 * placed, so its planes keep the frames of the stored outline.
 */
export function acceptedPorchRoofNode(
  porch: Porch,
  floor: Floor,
  joined: readonly JoinedRoofBodies[] = joinedAlone(porch, floor),
): RoofSceneNode | undefined {
  const storedRoof = porchRoof(porch)
  const node = mergedPorchRoof(
    joined.map((body) => {
      const { placed } = body
      const roof = storedRoof ?? placed.runOnOf ?? placed.body.roof
      const node = roofSceneNode(roof, { ...floor, walls: [] }, body)
      const limits = porchCoverLimits(body, floor.walls)
      return { placed, node: { ...node, wallCover: wallCoverOf(node, limits) } }
    }),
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
 * gable end ignores house walls, so the roof is built on a copy of the floor with no walls. Only
 * the surface that the roof puts over walls ends at them.
 */
export function porchRoofNode(porch: Porch, floor: Floor): RoofSceneNode | undefined {
  const accepted = acceptedPorch(porch)
  return accepted === undefined ? undefined : acceptedPorchRoofNode(accepted, floor)
}
