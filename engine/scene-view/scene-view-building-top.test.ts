import { describe, expect, it } from 'vitest'

import {
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  DEFAULT_CEILING_HEIGHT_MM,
  type Project,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'

const UPPER_ELEVATION_MM = 3000
const SAMPLE_RIDGE_HEIGHT_MM = 4200
const STACK_HEIGHT_ABOVE_TOP_WALL_MM = 914
const WALL_LENGTH_MM = 4000
const STACK_POSITION = { x: 5000, y: 3000 }
const TALL_CEILING_MM = 3600
const ROOM_SIDE_MM = 4000

interface House {
  roof: boolean
  stack: boolean
}

function floorWithWall(id: string, elevation: number) {
  const wall = createWall({ x: 0, y: 0 }, { x: WALL_LENGTH_MM, y: 0 }, { id: `${id}-wall` })
  return createFloor(id, { id, elevation, walls: [wall] })
}

/** A ground floor and an upper floor at 3000 with a wall each, a hip roof and a stack on request. */
function houseProject({ roof, stack }: House): Project {
  const upper = floorWithWall('upper', UPPER_ELEVATION_MM)
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [floorWithWall('ground', 0), roof ? { ...upper, roofs: [sampleRoof()] } : upper],
    chimneys: stack
      ? [createChimney({ id: 'stack', position: STACK_POSITION, baseFloorId: 'ground' })]
      : [],
  }
}

/** One closed room on the ground floor whose ceiling override is taller than the default walls. */
function tallCeilingRoomProject(): Project {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_SIDE_MM, y: 0 },
    { x: ROOM_SIDE_MM, y: ROOM_SIDE_MM },
    { x: 0, y: ROOM_SIDE_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `w${index}` }),
  )
  const project = createEmptyProject({
    name: 'Tall room',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return {
    ...project,
    floors: [createFloor('ground', { id: 'ground', elevation: 0, walls })],
    roomRecords: [
      {
        id: 'tall-room',
        floorId: 'ground',
        boundary: ['w0', 'w1', 'w2', 'w3'].map((wallId) => ({ wallId })),
        ceilingHeight: TALL_CEILING_MM,
      },
    ],
  }
}

function buildingTopOf(house: House, showRoof = true): number | undefined {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({ graph: deriveSceneGraph(houseProject(house)), edgeOverlay: false, showRoof })
  return view.extent.buildingTopWorld
}

describe('the building top of the scene view', () => {
  it('reaches the ridge of a roof on the upper floor', () => {
    expect(buildingTopOf({ roof: true, stack: false })).toBe(
      UPPER_ELEVATION_MM + SAMPLE_RIDGE_HEIGHT_MM,
    )
  })

  it('reaches the top of a stack that ends above the top wall when there is no roof', () => {
    const topOfUpperWalls = UPPER_ELEVATION_MM + DEFAULT_CEILING_HEIGHT_MM

    expect(buildingTopOf({ roof: false, stack: true })).toBe(
      topOfUpperWalls + STACK_HEIGHT_ABOVE_TOP_WALL_MM,
    )
  })

  it('stays at the top of the upper floor when there is no roof and no stack', () => {
    expect(buildingTopOf({ roof: false, stack: false })).toBe(
      UPPER_ELEVATION_MM + DEFAULT_CEILING_HEIGHT_MM,
    )
  })

  it.each([true, false])('is the same with the roof shown (%s) or hidden', (showRoof) => {
    expect(buildingTopOf({ roof: true, stack: false }, showRoof)).toBe(
      UPPER_ELEVATION_MM + SAMPLE_RIDGE_HEIGHT_MM,
    )
  })

  it('reaches the ceiling of a room taller than its walls when there is no roof or stack', () => {
    const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
    view.update({
      graph: deriveSceneGraph(tallCeilingRoomProject()),
      edgeOverlay: false,
      showRoof: true,
    })

    expect(view.extent.buildingTopWorld).toBe(TALL_CEILING_MM)
  })
})
