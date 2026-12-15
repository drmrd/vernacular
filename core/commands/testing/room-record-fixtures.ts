import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Floor, Point, Project, RoomRecord } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import { addWall } from '../handlers/wall-commands'
import { registerAllProjectCommands } from '../handlers/register-all-project-commands'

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

/** A dispatcher over every project command, the way the application wires it. */
export function dispatcherFor(project: Project): Dispatcher<Project> {
  const registry = registerAllProjectCommands(new CommandRegistry<Project>(), BUILTIN_ELEMENT_KINDS)
  return new Dispatcher(project, registry)
}

/** A command that replaces the walls array of the ground floor with one that has a partition. */
export function drawPartition() {
  return addWall(GROUND_FLOOR_ID, PARTITION_START, PARTITION_END)
}

/** A record of a loop floor whose faces carry no side, so a rebind would rewrite it. */
export function sideLessRecordOn(floorId: string): RoomRecord {
  return {
    id: `${PARLOR_RECORD_ID}-${floorId}`,
    floorId,
    boundary: ['south', 'east', 'north', 'west'].map((name) => ({ wallId: `${floorId}-${name}` })),
    anchor: WEST_HALF_POINT,
  }
}

/** Two loop floors with a side-less record on each. */
export function twoLoopsWithSideLessRecords(): Project {
  return {
    ...twoLoopsWithOneRecord(),
    roomRecords: [sideLessRecordOn(GROUND_FLOOR_ID), sideLessRecordOn(UPPER_FLOOR_ID)],
  }
}
