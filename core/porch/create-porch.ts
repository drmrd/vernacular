import type { Point } from '../model/types'
import type { BoxGutter, RoofEdgeKind } from '../model/roof'
import type {
  Porch,
  PorchEdge,
  PorchEdgeKind,
  PorchRailing,
  PorchRoof,
  PorchSteps,
  PorchSupports,
  PorchWallTie,
} from '../model/porch'

export interface NewPorchEdge {
  start: Point
  kind?: PorchEdgeKind | undefined
  roofEdge?: RoofEdgeKind
  gutter?: BoxGutter
  id?: string
}

export interface NewPorchSteps extends Omit<PorchSteps, 'id'> {
  id?: string
}

export interface NewPorchOptions {
  edges: NewPorchEdge[]
  deckDrop: number
  deckMaterial?: string
  plateHeight?: number
  wallTie?: PorchWallTie
  supports?: PorchSupports
  railing?: PorchRailing
  steps?: NewPorchSteps[]
  roof?: PorchRoof
  name?: string
  id?: string
}

function createPorchEdge(edge: NewPorchEdge): PorchEdge {
  const created: PorchEdge = {
    id: edge.id ?? globalThis.crypto.randomUUID(),
    start: edge.start,
    kind: edge.kind ?? 'open',
  }
  if (edge.roofEdge !== undefined) created.roofEdge = edge.roofEdge
  if (edge.gutter !== undefined) created.gutter = edge.gutter
  return created
}

function createPorchSteps(steps: NewPorchSteps): PorchSteps {
  return { ...steps, id: steps.id ?? globalThis.crypto.randomUUID() }
}

export function createPorch(options: NewPorchOptions): Porch {
  const porch: Porch = {
    id: options.id ?? globalThis.crypto.randomUUID(),
    outline: options.edges.map(createPorchEdge),
    deckDrop: options.deckDrop,
    steps: (options.steps ?? []).map(createPorchSteps),
  }
  if (options.name !== undefined) porch.name = options.name
  if (options.deckMaterial !== undefined) porch.deckMaterial = options.deckMaterial
  if (options.plateHeight !== undefined) porch.plateHeight = options.plateHeight
  if (options.wallTie !== undefined) porch.wallTie = options.wallTie
  if (options.supports !== undefined) porch.supports = options.supports
  if (options.railing !== undefined) porch.railing = options.railing
  if (options.roof !== undefined) porch.roof = options.roof
  return porch
}
