import { describe, expect, it } from 'vitest'

import {
  DEFAULT_CEILING_HEIGHT_MM,
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  deriveSceneGraph,
  sceneGraphForFloor,
  type Project,
} from '../../core'
import { sampleRoof } from '../../core/roof/roof-samples-test-support'
import { BUILTIN_ELEMENT_BUILDERS } from './builtin-builders'
import { createSceneView } from './scene-view'

const GROUND_ID = 'ground'
const ROOM_LENGTH_MM = 10000
const ROOM_WIDTH_MM = 6000
const UPPER_ID = 'upper'
const UPPER_ELEVATION_MM = 3000
const STACK_POSITION = { x: 5000, y: 3000 }

interface RoomOptions {
  roofed: boolean
  /** A stack that rises from the ground floor; through the roof when there is one. */
  stacked?: boolean
  /** A second floor above the ground floor, with the same room, that carries the roof. */
  upperFloor?: boolean
}

function closedRoom(floorId: string, elevation: number) {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_LENGTH_MM, y: 0 },
    { x: ROOM_LENGTH_MM, y: ROOM_WIDTH_MM },
    { x: 0, y: ROOM_WIDTH_MM },
  ]
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length]!, { id: `${floorId}-w${index}` }),
  )
  return createFloor(floorId, { id: floorId, elevation, walls })
}

/** Closed rooms, with a hip roof on the topmost when `roofed`. */
function roomProject({ roofed, stacked = false, upperFloor = false }: RoomOptions): Project {
  const project = createEmptyProject({
    name: 'Room',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const ground = closedRoom(GROUND_ID, 0)
  const top = upperFloor ? closedRoom(UPPER_ID, UPPER_ELEVATION_MM) : ground
  const roofedTop = roofed ? { ...top, roofs: [sampleRoof()] } : top
  return {
    ...project,
    floors: upperFloor ? [ground, roofedTop] : [roofedTop],
    ...(stacked
      ? {
          chimneys: [
            createChimney({ id: 'stack', position: STACK_POSITION, baseFloorId: GROUND_ID }),
          ],
        }
      : {}),
  }
}

function floorExtent(options: RoomOptions, floorId: string) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  const building = deriveSceneGraph(roomProject(options))
  view.update({
    graph: { ...sceneGraphForFloor(building, floorId), framedFloorId: floorId },
    edgeOverlay: false,
    showRoof: false,
  })
  return view.extent
}

function oneFloorExtent(roofed: boolean) {
  return floorExtent({ roofed }, GROUND_ID)
}

function buildingExtent(options: RoomOptions) {
  const view = createSceneView({ builders: BUILTIN_ELEMENT_BUILDERS })
  view.update({
    graph: deriveSceneGraph(roomProject(options)),
    edgeOverlay: false,
    showRoof: true,
  })
  return view.extent
}

describe('the framing of the one-floor view', () => {
  it('is the framing of the same room with no roof, because the roof is not drawn there', () => {
    const roofed = oneFloorExtent(true)
    const bare = oneFloorExtent(false)

    expect(roofed.pose).toEqual(bare.pose)
    expect(roofed.framingBounds).toEqual(bare.framingBounds)
    expect(roofed.bounds).toEqual(bare.bounds)
    expect(roofed.buildingTopWorld).toBe(bare.buildingTopWorld)
  })
})

describe('the framing of the one-floor view of a floor that has a stack and an upper floor', () => {
  it('counts a stack that rises through the hidden roof toward the top of the building', () => {
    const options = { roofed: true, stacked: true }

    const oneFloor = floorExtent(options, GROUND_ID)

    expect(oneFloor.buildingTopWorld).toBeGreaterThan(DEFAULT_CEILING_HEIGHT_MM)
    expect(oneFloor.buildingTopWorld).toBe(buildingExtent(options).buildingTopWorld)
  })

  it('frames an upper floor as it frames that floor with no roof', () => {
    const roofed = floorExtent({ roofed: true, upperFloor: true }, UPPER_ID)
    const bare = floorExtent({ roofed: false, upperFloor: true }, UPPER_ID)

    expect(roofed.pose).toEqual(bare.pose)
    expect(roofed.framingBounds).toEqual(bare.framingBounds)
    expect(roofed.bounds).toEqual(bare.bounds)
    expect(roofed.buildingTopWorld).toBe(bare.buildingTopWorld)
    expect(roofed.buildingTopWorld).toBeGreaterThanOrEqual(UPPER_ELEVATION_MM)
  })
})

describe('the framing of the whole-building view with the roof shown', () => {
  it('reaches above the top of the walls to the roof', () => {
    expect(buildingExtent({ roofed: true }).buildingTopWorld).toBeGreaterThan(
      DEFAULT_CEILING_HEIGHT_MM,
    )
    expect(buildingExtent({ roofed: false }).buildingTopWorld).toBe(DEFAULT_CEILING_HEIGHT_MM)
  })
})
