import { createEmptyProject, createFloor } from '../model/factories'
import type { Roof } from '../model/roof'
import type { Point } from '../model/types'
import { createRoof } from '../roof/create-roof'
import { roofFootprint } from '../roof/roof-body'
import { nodesOf } from './nodes-of'
import { roofKind } from './roof-kind'
import type { RoofSceneNode } from './roof-scene-node'
import { deriveSceneGraph, type SceneGraph } from './scene-graph'

const OVERHANG = 400
const PITCH = 0.75

function rectangleRoof(id: string, min: Point, max: Point): Roof {
  const corners: Point[] = [
    { x: min.x, y: min.y },
    { x: max.x, y: min.y },
    { x: max.x, y: max.y },
    { x: min.x, y: max.y },
  ]
  return createRoof({
    id,
    edges: corners.map((start) => ({ start })),
    pitch: PITCH,
    overhang: OVERHANG,
  })
}

/** An 8200 by 6200 mm roof. */
export function largeRoof(id = 'large'): Roof {
  return rectangleRoof(id, { x: -100, y: -100 }, { x: 8100, y: 6100 })
}

/** A 3000 by 2500 mm roof that lies wholly inside `largeRoof`. */
export function smallRoof(id = 'small'): Roof {
  return rectangleRoof(id, { x: 2000, y: 1500 }, { x: 5000, y: 4000 })
}

/** The scene graph of one floor holding the roofs in the given order. */
export function sceneOfRoofs(roofs: readonly Roof[]): SceneGraph {
  const project = createEmptyProject({
    name: 'House',
    period: 'victorian',
    units: 'metric',
    appVersion: '0.0.0',
  })
  project.floors = [{ ...createFloor('Ground', { id: 'ground' }), roofs: [...roofs] }]
  return deriveSceneGraph(project)
}

export interface CoveredRoofCase {
  readonly name: string
  readonly roofs: readonly Roof[]
  /** The roof that another roof covers entirely. */
  readonly coveredRoofId: string
}

/** Roofs where one is covered by another, which leaves it a node with no lines and no planes. */
export const COVERED_ROOF_CASES: readonly CoveredRoofCase[] = [
  {
    name: 'a twin at the same footprint',
    roofs: [largeRoof('first'), largeRoof('twin')],
    coveredRoofId: 'twin',
  },
  {
    name: 'a small roof listed after the large one',
    roofs: [largeRoof(), smallRoof()],
    coveredRoofId: 'small',
  },
  {
    name: 'a small roof listed before the large one',
    roofs: [smallRoof(), largeRoof()],
    coveredRoofId: 'small',
  },
]

export function roofNodeOf(graph: SceneGraph, roofId: string): RoofSceneNode {
  const found = nodesOf(graph, roofKind).find((node) => node.roofId === roofId)
  if (found === undefined) {
    throw new Error(`no roof node for ${roofId}`)
  }
  return found
}

/** The footprint outline of a roof as the roof derivation computes it. */
export function footprintOf(roof: Roof): Point[] {
  return roofFootprint(roof)
}
