import type { Point } from '../model/types'
import type { Roof, RoofEdge, RoofEdgeKind } from '../model/roof'

export interface NewRoofEdge {
  start: Point
  kind?: RoofEdgeKind
  id?: string
}

export interface NewRoofOptions {
  edges: NewRoofEdge[]
  pitch: number
  overhang: number
  rakeOverhang?: number
  plateHeight?: number
  name?: string
  id?: string
}

function createRoofEdge(edge: NewRoofEdge): RoofEdge {
  return {
    id: edge.id ?? globalThis.crypto.randomUUID(),
    start: edge.start,
    kind: edge.kind ?? 'eave',
  }
}

export function createRoof(options: NewRoofOptions): Roof {
  const roof: Roof = {
    id: options.id ?? globalThis.crypto.randomUUID(),
    outline: options.edges.map(createRoofEdge),
    pitch: options.pitch,
    overhang: options.overhang,
    rakeOverhang: options.rakeOverhang ?? options.overhang,
  }
  if (options.name !== undefined) roof.name = options.name
  if (options.plateHeight !== undefined) roof.plateHeight = options.plateHeight
  return roof
}
