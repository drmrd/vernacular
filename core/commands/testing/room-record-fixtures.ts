import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Floor, Point, Project, RoomRecord } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'

const WIDTH_MM = 4000
const DEPTH_MM = 3000

export const PARLOR_RECORD_ID = 'parlor'
export const GROUND_FLOOR_ID = 'g'
export const UPPER_FLOOR_ID = 'u'

/** Inside the west half of a loop divided down the middle. */
export const WEST_HALF_POINT: Point = { x: 600, y: 700 }
export const PARTITION_START: Point = { x: WIDTH_MM / 2, y: 0 }
export const PARTITION_END: Point = { x: WIDTH_MM / 2, y: DEPTH_MM }

/** A closed loop of four walls, one room, under wall ids that start with the floor id. */
export function loopFloor(floorId: string): Floor {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: WIDTH_MM, y: 0 }
  const northEast = { x: WIDTH_MM, y: DEPTH_MM }
  const northWest = { x: 0, y: DEPTH_MM }
  return createFloor(floorId, {
    id: floorId,
    walls: [
      createWall(southWest, southEast, { id: `${floorId}-south` }),
      createWall(southEast, northEast, { id: `${floorId}-east` }),
      createWall(northEast, northWest, { id: `${floorId}-north` }),
      createWall(northWest, southWest, { id: `${floorId}-west` }),
    ],
  })
}

/** A record of the only room of the floor as the floor is drawn now. */
export function recordOfLoopRoom(floor: Floor): RoomRecord {
  const [room] = deriveFloorPlanGeometry(floor).rooms
  if (room === undefined) throw new Error(`expected a room on floor ${floor.id}`)
  return {
    id: PARLOR_RECORD_ID,
    floorId: floor.id,
    boundary: room.faces.map(({ wallId, side }) => ({ wallId, side })),
    anchor: WEST_HALF_POINT,
  }
}

/** Two floors of one room each, with a record of the ground floor room. */
export function twoLoopsWithOneRecord(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  const ground = loopFloor(GROUND_FLOOR_ID)
  return {
    ...project,
    floors: [ground, loopFloor(UPPER_FLOOR_ID)],
    roomRecords: [recordOfLoopRoom(ground)],
  }
}
