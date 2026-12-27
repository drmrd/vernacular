import {
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
  upperWalls,
} from '../bay/bay-house-test-support'
import type { SurfaceRef } from '../model/paint'
import type { Porch } from '../model/porch'
import type { Roof } from '../model/roof'
import { samplePorch } from '../porch/porch-samples-test-support'
import { GABLE_KINDS, sampleRoof } from '../roof/roof-samples-test-support'
import { porchRoofNode } from './porch-roof-node'
import { deriveSceneGraph } from './scene-graph'

export const GROUND_ROOF_ID = 'roof-ground'
export const UPPER_ROOF_ID = 'roof-upper'
/** Where the porch stands: clear of the house, to the north of it. */
const PORCH_NORTH_MM = 12000
/** How far east the roof of the ground story stands, clear of the story above it. */
const GROUND_ROOF_EAST_MM = 20000

const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })

function gabledPorch(): Porch {
  const porch = samplePorch()
  return {
    ...porch,
    outline: porch.outline.map((edge) => ({
      ...edge,
      start: { x: edge.start.x, y: edge.start.y + PORCH_NORTH_MM },
      ...(edge.id === 'east' || edge.id === 'west' ? { roofEdge: 'gable' as const } : {}),
    })),
  }
}

function groundRoof(): Roof {
  const roof = sampleRoof(GABLE_KINDS, { id: GROUND_ROOF_ID })
  const outline = roof.outline.map((edge) => ({
    ...edge,
    start: { x: edge.start.x + GROUND_ROOF_EAST_MM, y: edge.start.y },
  }))
  return { ...roof, outline }
}

const PORCH = gabledPorch()
const GROUND = houseFloor([southBay()], {
  walls: [...houseWalls(), PARTITION, GARDEN],
  roofs: [groundRoof()],
  porches: [PORCH],
})
const UPPER = houseFloor([], {
  id: UPPER_FLOOR_ID,
  elevation: STOREY_MM,
  walls: upperWalls(),
  roofs: [sampleRoof(GABLE_KINDS, { id: UPPER_ROOF_ID })],
})

/**
 * A house of two stories, each under a roof with a gable to the east and the west. The ground story
 * has a bay on its south wall, a partition, a garden wall, and a porch with two gables of its own.
 * The walls run counterclockwise, so the right side of each house wall and facet is outdoors.
 */
export const EXTERIOR_GRAPH = deriveSceneGraph(houseProject(GROUND, UPPER))

export function gableSurface(
  roofId: string,
  edgeId: string,
  side: 'outside' | 'inside' = 'outside',
): SurfaceRef {
  return { kind: 'gable-wall', roofId, edgeId, side }
}

/** The outsides of the gables of the porch roof, which belong to the porch and not to a roof. */
export function porchGableSurfaces(): SurfaceRef[] {
  return (porchRoofNode(PORCH, GROUND)?.gableWalls ?? []).map((gable) => gable.outside)
}
