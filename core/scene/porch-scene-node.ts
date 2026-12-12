import { nextOf } from '../geometry/convex-loop-rules'
import { subtract, unit } from '../geometry/vector'
import type { ElementSceneNode } from '../elements/element-scene-node'
import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Floor, Point } from '../model/types'
import { derivePorchGeometry, type PorchGeometry } from '../porch/porch-geometry'
import type { RoofSceneNode } from './roof-scene-node'

export const PORCH_NODE_PREFIX = 'porch:'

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

/** The unit direction of the first attached edge, or of the first edge when none is attached. */
function porchAxis(porch: Porch): Point {
  const attachedIndex = porch.outline.findIndex((edge) => edge.kind === 'attached')
  const index = Math.max(attachedIndex, 0)
  const edge = porch.outline[index]!
  return unit(subtract(nextOf(porch.outline, index, edge).start, edge.start))
}

/** The roof is carried as a roof node, not as roof geometry. */
function withoutRoof(geometry: PorchGeometry): PorchPartsGeometry {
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
  const geometry = withoutRoof(derivePorchGeometry(porch, context))
  return {
    ...geometry,
    id: `${PORCH_NODE_PREFIX}${porch.id}`,
    kind: 'porch',
    element: { kind: 'porch', id: porch.id },
    floorId: context.floor.id,
    ...(porch.name === undefined ? {} : { name: porch.name }),
    surfaces: porchSurfaces(porch.id),
    axis: porchAxis(porch),
    top: porchTop(geometry),
  }
}
