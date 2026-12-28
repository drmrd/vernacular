/* eslint-disable no-magic-numbers -- the places and heights of the sample house and its porch */
import {
  HOUSE_CEILING_HEIGHT_MM,
  houseFloor,
  houseWall,
  houseWalls,
} from '../bay/bay-house-test-support'
import { boxRoof } from '../commands/testing/box-roof'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import type { Floor, Point, Wall } from '../model/types'
import { createPorch } from '../porch/create-porch'
import { heightsOver } from './roof-wall-cover-test-support'
import type { SceneGraph, WallSceneNode } from './scene-graph'

/** The porch lies on the outer face of the south wall, 2000 deep, from x 1000 to 5000. */
const PORCH = { west: 1000, east: 5000, south: -2075, north: -75 }
/** The outer face of the west wall of a wing in front of the east half of the house. */
const WING_FACE_X_MM = 5525
/** The outer faces of the house, where the plate line of its roof lies. */
const HOUSE = { westMm: -75, southMm: -75, widthMm: 8150, depthMm: 6150 }

interface PorchChanges {
  plateHeight?: number
  /** Where the attached edge lies, for a porch that the wall has moved away from. */
  north?: number
}

/** A porch of 4 m by 2 m on the south wall of the house, with a roof that falls 1 in 4. */
export function frontPorch({ plateHeight = 2400, north = PORCH.north }: PorchChanges = {}): Porch {
  return createPorch({
    id: 'porch',
    edges: [
      { id: 'south', start: { x: PORCH.west, y: PORCH.south } },
      { id: 'east', start: { x: PORCH.east, y: PORCH.south } },
      { id: 'north', start: { x: PORCH.east, y: north }, kind: 'attached' },
      { id: 'west', start: { x: PORCH.west, y: north } },
    ],
    deckDrop: 150,
    plateHeight,
    roof: { pitch: 0.25, overhang: 300 },
  })
}

/** The front porch made longer, up to the west wall of a wing, and attached to that wall too. */
export function porchToTheWing(): Porch {
  const porch = frontPorch()
  const outline = porch.outline.map((edge) => {
    const start = { ...edge.start, x: edge.start.x === PORCH.east ? WING_FACE_X_MM : edge.start.x }
    return { ...edge, start, ...(edge.id === 'east' ? { kind: 'attached' as const } : {}) }
  })
  return { ...porch, outline }
}

/** A hip roof from the outer faces of the house, with its plate at the height. */
export function houseRoof(plateHeight: number): Roof {
  return { ...boxRoof('house', HOUSE), plateHeight }
}

/** A garden wall from the south wall out under the porch roof and on past its eave. */
export function gardenWall(x = 1500): Wall {
  return houseWall('garden', { x, y: 0 }, { x, y: -4000 })
}

/** The house with the garden wall, the porch, and whatever the changes add. */
export function houseWithPorch(porch: Porch, changes: Partial<Floor> = {}): Floor {
  return houseFloor([], { walls: [...houseWalls(), gardenWall()], porches: [porch], ...changes })
}

export function wallNodeOf(graph: SceneGraph, wallId: string): WallSceneNode {
  const node = graph.walls.find(({ id }) => id === `wall:${wallId}`)
  if (node === undefined) throw new Error(`the graph has no wall ${wallId}`)
  return node
}

/** How high the wall is over the point: the lowest roof that cuts it there, or its flat height. */
export function topOver(graph: SceneGraph, wallId: string, point: Point): number {
  const heights = heightsOver(wallNodeOf(graph, wallId).topCut ?? [], point)
  return Math.min(HOUSE_CEILING_HEIGHT_MM, ...heights)
}
