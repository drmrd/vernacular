import type { BayGrounds } from '../bay/bay-ground'
import { nextOf } from '../geometry/convex-loop-rules'
import { subtract, unit } from '../geometry/vector'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { PorchSurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Point } from '../model/types'
import { derivePorchParts, type PorchPartsGeometry } from '../porch/porch-geometry'
import { acceptedPorch } from '../porch/porch-rules'
import { porchElementRef, porchNodeId, porchPartSurface } from './porch-node-id'
import { acceptedPorchRoofNode } from './porch-roof-node'
import { withFloorAbove, type JoinedRoofBodies, type RoofSceneNode } from './roof-scene-node'

export { PORCH_NODE_PREFIX } from './porch-node-id'

export interface PorchSurfaces {
  floor: PorchSurfaceRef
  ceiling: PorchSurfaceRef
  columns: PorchSurfaceRef
  piers: PorchSurfaceRef
  steps: PorchSurfaceRef
  railing: PorchSurfaceRef
  trim: PorchSurfaceRef
  base: PorchSurfaceRef
}

export interface PorchSceneNode extends ElementSceneNode, PorchPartsGeometry {
  /** `porch:<porchId>`. */
  id: string
  kind: 'porch'
  name?: string
  surfaces: PorchSurfaces
  /**
   * Unit direction of the house edge. Square columns and piers line up with it, and the deck boards
   * run square to it.
   */
  axis: Point
  roof?: RoofSceneNode
  /** Highest point above the floor's finished floor, in millimeters. */
  top: number
  /** Highest point of the deck, railing, and beams, with the roof left out, in millimeters. */
  partsTop: number
}

export function isPorchSceneNode(node: ElementSceneNode): node is PorchSceneNode {
  return node.kind === 'porch'
}

export interface PorchNodeContext {
  floor: Floor
  gradeElevation: number
  /** Whether the host floor stands over another story. Left out means no. */
  overStory?: boolean
  /** The ground of each bay window near the porch. Left out means none. */
  bayGrounds?: BayGrounds
  /** The floor next above the host floor, which draws the porch roof seen from above. */
  floorAboveId?: string
  /**
   * One entry for each roof body of the porch: the placed body and the bodies near it, to join its
   * roof to.
   */
  joined?: readonly JoinedRoofBodies[]
}

function porchSurfaces(porchId: string): PorchSurfaces {
  return {
    floor: { kind: 'porch-floor', porchId },
    ceiling: { kind: 'porch-ceiling', porchId },
    columns: porchPartSurface(porchId, 'columns'),
    piers: porchPartSurface(porchId, 'piers'),
    steps: porchPartSurface(porchId, 'steps'),
    railing: porchPartSurface(porchId, 'railing'),
    trim: porchPartSurface(porchId, 'trim'),
    base: porchPartSurface(porchId, 'base'),
  }
}

/** The axis of a porch whose outline gives no edge direction to turn to. */
const FALLBACK_PORCH_AXIS: Point = { x: 1, y: 0 }

/**
 * The unit direction of the first attached edge, or of the first edge when none is attached.
 * An empty outline or a zero-length edge gives the fallback axis, so the axis stays finite.
 */
function porchAxis(porch: Porch): Point {
  const attachedIndex = porch.outline.findIndex((edge) => edge.kind === 'attached')
  const index = Math.max(attachedIndex, 0)
  const edge = porch.outline[index]
  if (edge === undefined) return FALLBACK_PORCH_AXIS
  const direction = subtract(nextOf(porch.outline, index, edge).start, edge.start)
  if (Math.hypot(direction.x, direction.y) === 0) return FALLBACK_PORCH_AXIS
  return unit(direction)
}

function partsTopOf(geometry: PorchPartsGeometry): number {
  return Math.max(
    geometry.levels.deckTop,
    ...geometry.railings.map((run) => run.top),
    ...geometry.beams.map((beam) => beam.top),
  )
}

/**
 * The node of a porch, given `accepted`, what `acceptedPorch` gives for it, so a caller that has
 * checked the porch does not check it again. A porch that breaks a rule gives empty parts and no
 * roof.
 */
export function porchSceneNodeOf(
  porch: Porch,
  accepted: Porch | undefined,
  context: PorchNodeContext,
): PorchSceneNode {
  const geometry = derivePorchParts(porch, accepted, context)
  const ownRoof =
    accepted === undefined
      ? undefined
      : acceptedPorchRoofNode(accepted, context.floor, context.joined)
  const roof = ownRoof === undefined ? undefined : withFloorAbove(ownRoof, context.floorAboveId)
  const partsTop = partsTopOf(geometry)
  return {
    ...geometry,
    id: porchNodeId(porch.id),
    kind: 'porch',
    element: porchElementRef(porch.id),
    floorId: context.floor.id,
    ...(porch.name === undefined ? {} : { name: porch.name }),
    surfaces: porchSurfaces(porch.id),
    axis: porchAxis(porch),
    ...(roof === undefined ? {} : { roof }),
    top: Math.max(partsTop, roof?.top ?? partsTop),
    partsTop,
  }
}

export function porchSceneNode(porch: Porch, context: PorchNodeContext): PorchSceneNode {
  return porchSceneNodeOf(porch, acceptedPorch(porch), context)
}
