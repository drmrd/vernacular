import { clipToHalfPlanes } from '../geometry/convex-clip'
import type { SurfaceRef } from '../model/paint'
import { isPorch, type Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Point, Wall } from '../model/types'
import { porchRoof } from '../porch/porch-roof'
import { porchRoofBodies } from '../porch/porch-roof-bodies'
import { acceptedPorch } from '../porch/porch-rules'
import { woundStoredPorch } from '../porch/porch-winding'
import { abuttingSides, liesAlongWall } from '../roof/abutting-sides'
import { placedRoofBodyOf, type PlacedRoofBody } from '../roof/placed-roof-bodies'
import { roofFootprint } from '../roof/roof-body'
import {
  groundAboveRoof,
  groundPassedOver,
  wallCoverLimits,
  wallCoverOf,
  type LimitedRoofBody,
  type WallCoverLimit,
} from '../roof/wall-cover'
import { mergedPorchRoof, type PorchBodyNode } from './merged-porch-roof'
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

/** The roof of the body as the porch stores it, before a side moves out over the house. */
function roofBeforeRunOn(placed: PlacedRoofBody, porch: Porch): Roof {
  return porchRoof(woundStoredPorch(porch)) ?? placed.runOnOf ?? placed.body.roof
}

/**
 * Where the walls end the surface that one body of a porch roof puts over walls. A body that runs
 * on over the house has the limits of the roof it carries on, because it can still end against the
 * wall along part of the side.
 */
function porchCoverLimits(
  placed: PlacedRoofBody,
  porch: Porch,
  walls: readonly Wall[],
): WallCoverLimit[] {
  const roof = roofBeforeRunOn(placed, porch)
  const againstWalls = abuttingSides(roof).filter((side) => liesAlongWall(side, porch))
  return wallCoverLimits(againstWalls, roofFootprint(roof), walls)
}

interface LimitedPorchBody extends PorchBodyNode {
  limits: WallCoverLimit[]
  /**
   * Where the body keeps the surface over walls: up to its limits, and beyond them where it passes
   * over the walls or lies above another roof, short of the walls that roof ends against.
   */
  grounds: Point[][]
}

/** Where the walls end the surface that a body near a porch roof puts over walls. */
function neighborCoverLimits(neighbor: PlacedRoofBody, walls: readonly Wall[]): WallCoverLimit[] {
  const { source, body } = neighbor
  return isPorch(source)
    ? porchCoverLimits(neighbor, source, walls)
    : wallCoverLimits(abuttingSides(body.roof), roofFootprint(body.roof), walls)
}

/** The bodies near this one that other roofs and porches put on its floor. */
function otherRoofsOfFloor(
  { placed, others }: JoinedRoofBodies,
  walls: readonly Wall[],
): LimitedRoofBody[] {
  return others
    .filter(({ source, floorId }) => source !== placed.source && floorId === placed.floorId)
    .map((other) => ({ placed: other, limits: neighborCoverLimits(other, walls) }))
}

/**
 * Every limit that the wall cover of one body of a porch roof reads from the walls of the floor:
 * its own, and those of the other roofs near it.
 */
export function wallCoverLimitsNear(
  body: JoinedRoofBodies,
  porch: Porch,
  walls: readonly Wall[],
): (readonly WallCoverLimit[])[] {
  return [
    porchCoverLimits(body.placed, porch, walls),
    ...otherRoofsOfFloor(body, walls).map(({ limits }) => limits),
  ]
}

function limitedPorchBody(body: JoinedRoofBodies, porch: Porch, floor: Floor): LimitedPorchBody {
  const roof = roofBeforeRunOn(body.placed, porch)
  const node = roofSceneNode(roof, { ...floor, walls: [] }, body)
  const limits = porchCoverLimits(body.placed, porch, floor.walls)
  const otherRoofs = otherRoofsOfFloor(body, floor.walls)
  return {
    placed: body.placed,
    node,
    limits,
    grounds: [
      clipToHalfPlanes(roofFootprint(roof), limits),
      ...limits.flatMap((limit) => [
        ...groundPassedOver(node, limit),
        ...otherRoofs.flatMap((other) => groundAboveRoof(node, limit, other)),
      ]),
    ],
  }
}

/**
 * The roof node of each body of a porch. Only one of the bodies that share a surface draws it, so
 * what a body draws stays in the surface over walls wherever any body of the porch has its ground.
 */
function porchBodyNodes(
  porch: Porch,
  floor: Floor,
  joined: readonly JoinedRoofBodies[],
): PorchBodyNode[] {
  const bodies = joined.map((body) => limitedPorchBody(body, porch, floor))
  const allGrounds = bodies.flatMap(({ grounds }) => grounds)
  return bodies.map(({ placed, node, limits }) => ({
    placed,
    node: { ...node, wallCover: wallCoverOf(node, limits, allGrounds) },
  }))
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
  const node = mergedPorchRoof(porchBodyNodes(porch, floor, joined))
  if (node === undefined) return undefined
  const trim = porchPartSurface(porch.id, 'trim')
  return {
    ...node,
    id: porchNodeId(porch.id),
    element: porchElementRef(porch.id),
    planes: node.planes.map((plane) => porchRoofPlane(plane, porch.id)),
    gableWalls: node.gableWalls.map((wall) => porchGableWall(wall, trim)),
    trimSurface: trim,
    gutterSurface: { kind: 'porch-gutter', porchId: porch.id },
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
