import { boxRoof } from '../commands/testing/box-roof'
import {
  createChimney,
  createDimension,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createStair,
  createUnderlay,
  createWall,
} from '../model/factories'
import type { Floor, Project } from '../model/types'
import { createPorch } from '../porch/create-porch'

export const GROUND_FLOOR_ID = 'floor-ground'
export const UPPER_FLOOR_ID = 'floor-upper'

const ROOM_WIDTH_MM = 4000
const ROOM_DEPTH_MM = 3000
const UPPER_ELEVATION_MM = 2800
const PORCH_SIZE_MM = 1500
const PORCH_DECK_DROP_MM = 300
const CHIMNEY_POSITION = { x: 3500, y: 1500 }
const IMAGE_SIZE_PX = 800

type Point = { x: number; y: number }

function closedWallLoop(prefix: string): Floor['walls'] {
  const southWest: Point = { x: 0, y: 0 }
  const southEast: Point = { x: ROOM_WIDTH_MM, y: 0 }
  const northEast: Point = { x: ROOM_WIDTH_MM, y: ROOM_DEPTH_MM }
  const northWest: Point = { x: 0, y: ROOM_DEPTH_MM }
  return [
    createWall(southWest, southEast, { id: `${prefix}-wall-south` }),
    createWall(southEast, northEast, { id: `${prefix}-wall-east` }),
    createWall(northEast, northWest, { id: `${prefix}-wall-north` }),
    createWall(northWest, southWest, { id: `${prefix}-wall-west` }),
  ]
}

function porchBesideTheHouse(prefix: string) {
  const edge = (side: string, x: number, y: number) => ({
    id: `${prefix}-porch-${side}`,
    start: { x, y },
  })
  const east = ROOM_WIDTH_MM + PORCH_SIZE_MM
  return createPorch({
    id: `${prefix}-porch`,
    deckDrop: PORCH_DECK_DROP_MM,
    edges: [
      edge('south', ROOM_WIDTH_MM, 0),
      edge('east', east, 0),
      edge('north', east, PORCH_SIZE_MM),
      edge('west', ROOM_WIDTH_MM, PORCH_SIZE_MM),
    ],
  })
}

function tracing(id: string) {
  const image = { scope: 'project', contentHash: 'tracec0de' } as const
  return { ...createUnderlay({ image, width: IMAGE_SIZE_PX, height: IMAGE_SIZE_PX }), id }
}

/** The ids of one floor's elements all start with `prefix`, so no id is shared between floors. */
function furnishedFloor(prefix: string, floor: Floor): Floor {
  const door = createOpening({
    type: 'single-swing-door',
    hostWallId: `${prefix}-wall-south`,
    position: 1000,
    width: 800,
    id: `${prefix}-door`,
  })
  const sofa = createFurnitureInstance({
    id: `${prefix}-sofa`,
    assetRef: { scope: 'project', contentHash: 'sofac0de' },
    position: { x: 1500, y: 900 },
    footprint: { width: 2000, depth: 900 },
  })
  const dimension = createDimension({
    start: { x: 0, y: 0 },
    end: { x: ROOM_WIDTH_MM, y: 0 },
    offset: 300,
    id: `${prefix}-dimension`,
  })
  return {
    ...floor,
    walls: closedWallLoop(prefix),
    openings: [door],
    furniture: [sofa],
    underlays: [tracing(`${prefix}-tracing`)],
    dimensions: [dimension],
    roofs: [boxRoof(`${prefix}-roof`, { widthMm: ROOM_WIDTH_MM, depthMm: ROOM_DEPTH_MM })],
    porches: [porchBesideTheHouse(prefix)],
  }
}

/**
 * Two floors that each hold one element of every built-in kind, joined by a stair, with a chimney
 * that stands on each floor. The room nodes come from the closed wall loop of each floor.
 */
export function twoFurnishedFloors(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const ground = createFloor('Ground', { id: GROUND_FLOOR_ID })
  const upper = createFloor('Upper', { id: UPPER_FLOOR_ID, elevation: UPPER_ELEVATION_MM })
  return {
    ...project,
    floors: [furnishedFloor('ground', ground), furnishedFloor('upper', upper)],
    stairs: [
      createStair({
        id: 'stair',
        connection: { fromFloorId: GROUND_FLOOR_ID, toFloorId: UPPER_FLOOR_ID },
      }),
    ],
    chimneys: [
      createChimney({
        id: 'ground-chimney',
        position: CHIMNEY_POSITION,
        baseFloorId: GROUND_FLOOR_ID,
      }),
      createChimney({
        id: 'upper-chimney',
        position: CHIMNEY_POSITION,
        baseFloorId: UPPER_FLOOR_ID,
      }),
    ],
  }
}

/** The project with its ground floor replaced by a new object that only has another name. */
export function withRenamedGround(project: Project): Project {
  const [ground, ...others] = project.floors
  if (ground === undefined) throw new Error('expected a ground floor in the project')
  return { ...project, floors: [{ ...ground, name: 'Parlor floor' }, ...others] }
}
