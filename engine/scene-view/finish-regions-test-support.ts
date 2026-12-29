// The partitioned house on two stories, with a sofa on each, a solid finish on the walls of the
// left room of the ground story, and the finish regions that the view tests give it.

import {
  addFinishRegion,
  colorFromHex,
  createFurnitureInstance,
  finishRegionRef,
  solidTreatment,
  type FinishRegion,
  type Project,
  type SurfaceRef,
} from '../../core'
import {
  STOREY_MM,
  UPPER_FLOOR_ID,
  houseProject,
  upperWalls,
} from '../../core/bay/bay-house-test-support'
import { roomNodeAt } from '../../core/commands/testing/room-finish-fixtures'
import { dispatcherFor } from '../../core/commands/testing/room-record-fixtures'
import type { FinishRegionPart } from '../../core/model/finish-regions'
import { bandPart } from '../../core/scene/finish-region-covers-test-support'
import { PARTITION, WEST_POINT, finishRoomWalls } from '../scene/indoor-wall-faces-test-support'
import { dividedFloor } from '../scene/region-wall-sections-test-support'

export const WALL_HEX = '#aa3322'
export const BAND_HEX = '#3344bb'
export const WALL_PAINT = solidTreatment(colorFromHex(WALL_HEX), 'matte')
export const BAND_PAINT = solidTreatment(colorFromHex(BAND_HEX), 'matte')

const sofa = (id: string) =>
  createFurnitureInstance({
    id,
    assetRef: { scope: 'user', contentHash: 'sofa' },
    position: { x: 6500, y: 4500 },
    footprint: { width: 900, depth: 600 },
  })

export function twoStoryPartitionedHouse(): Project {
  const upper = dividedFloor({
    id: UPPER_FLOOR_ID,
    elevation: STOREY_MM,
    walls: [...upperWalls(), { ...PARTITION, id: 'upper-partition' }],
    furniture: [sofa('upper-sofa')],
  })
  const project = houseProject(dividedFloor({ furniture: [sofa('ground-sofa')] }), upper)
  finishRoomWalls(project, WEST_POINT, WALL_PAINT)
  return project
}

export interface RoomRegionChoice {
  floorId?: string
  part?: FinishRegionPart
}

/** Adds a region to the left room of a story, by default a wainscot of 900 mm on the ground. */
export function addRoomRegion(
  project: Project,
  id: string,
  choice: RoomRegionChoice = {},
): FinishRegion {
  const { floorId = 'ground', part = bandPart() } = choice
  const room = roomNodeAt(project, WEST_POINT, floorId)
  const region = { id, parts: [part], target: { kind: 'room' as const, room } }
  dispatcherFor(project).dispatch(addFinishRegion(region, BAND_PAINT))
  return project.finishRegions!.at(-1)!
}

export function addExteriorRegion(project: Project, id: string): FinishRegion {
  const target = { kind: 'story-exterior' as const, floorId: 'ground' }
  dispatcherFor(project).dispatch(addFinishRegion({ id, parts: [bandPart()], target }, BAND_PAINT))
  return project.finishRegions!.at(-1)!
}

export const refOf = (region: FinishRegion): SurfaceRef => finishRegionRef(region)
