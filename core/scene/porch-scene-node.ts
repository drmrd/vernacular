import { nextOf } from '../geometry/convex-loop-rules'
import { subtract, unit } from '../geometry/vector'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Point } from '../model/types'
import { derivePorchGeometry, type PorchGeometry } from '../porch/porch-geometry'
import { porchNodeId } from './porch-node-id'
import { porchRoofNode } from './porch-roof-node'
import type { RoofSceneNode } from './roof-scene-node'

export { PORCH_NODE_PREFIX } from './porch-node-id'

type PorchPartsGeometry = Omit<PorchGeometry, 'roof'>

export interface PorchSurfaces {
  floor: SurfaceRef
  ceiling: SurfaceRef
  columns: SurfaceRef
  piers: SurfaceRef
  steps: SurfaceRef
  railing: SurfaceRef
  trim: SurfaceRef
}

export interface PorchSceneNode extends ElementSceneNode, PorchPartsGeometry {
  /** `porch:<porchId>`. */
  id: string
  kind: 'porch'
  name?: string
  surfaces: PorchSurfaces
  /** Unit direction that square columns and piers are turned to. */
  axis: Point
  roof?: RoofSceneNode
  /** Highest point above the floor's finished floor, in millimeters. */
  top: number
}

export interface PorchNodeContext {
  floor: Floor
  gradeElevation: number
}

function porchSurfaces(porchId: string): PorchSurfaces {
  return {
    floor: { kind: 'porch-floor', porchId },
    ceiling: { kind: 'porch-ceiling', porchId },
    columns: { kind: 'porch-part', porchId, part: 'columns' },
    piers: { kind: 'porch-part', porchId, part: 'piers' },
    steps: { kind: 'porch-part', porchId, part: 'steps' },
    railing: { kind: 'porch-part', porchId, part: 'railing' },
    trim: { kind: 'porch-part', porchId, part: 'trim' },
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

/** The roof is carried as a roof node, not as roof geometry. */
function withoutRoofGeometry(geometry: PorchGeometry): PorchPartsGeometry {
  const rest = { ...geometry }
  delete rest.roof
  return rest
}

function porchTop(geometry: PorchPartsGeometry): number {
  return Math.max(
    geometry.levels.deckTop,
    ...geometry.railings.map((run) => run.top),
    ...geometry.beams.map((beam) => beam.top),
  )
}

export function porchSceneNode(porch: Porch, context: PorchNodeContext): PorchSceneNode {
  const geometry = withoutRoofGeometry(derivePorchGeometry(porch, context))
  const roof = porchRoofNode(porch, context.floor)
  const partsTop = porchTop(geometry)
  return {
    ...geometry,
    id: porchNodeId(porch.id),
    kind: 'porch',
    element: { kind: 'porch', id: porch.id },
    floorId: context.floor.id,
    ...(porch.name === undefined ? {} : { name: porch.name }),
    surfaces: porchSurfaces(porch.id),
    axis: porchAxis(porch),
    ...(roof === undefined ? {} : { roof }),
    top: Math.max(partsTop, roof?.top ?? partsTop),
  }
}
