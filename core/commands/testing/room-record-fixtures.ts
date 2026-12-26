import { BUILTIN_ELEMENT_KINDS } from '../../elements/builtin-kinds'
import { createEmptyProject, createFloor, createWall } from '../../model/factories'
import type { Floor, Point, Project, RoomOverride, RoomRecord, Wall } from '../../model/types'
import { deriveFloorPlanGeometry } from '../../topology/floor-plan-geometry'
import type { PlanRoom } from '../../topology/wall-face-records'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import type { RoomTarget } from '../handlers/room-commands'
import { addWall } from '../handlers/wall-commands'
import { registerAllProjectCommands } from '../handlers/register-all-project-commands'

const WIDTH_MM = 4000
const DEPTH_MM = 3000

export const PARLOR_RECORD_ID = 'parlor'
export const NEW_RECORD_ID = 'new-record'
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

/** The corners of the rectangle between a south-west and a north-east corner. */
export function rectangleCorners(southWest: Point, northEast: Point): Point[] {
  return [
    southWest,
    { x: northEast.x, y: southWest.y },
    northEast,
    { x: southWest.x, y: northEast.y },
  ]
}

/** A closed run of walls through the corners, with ids that count from zero after the prefix. */
export function closedWalls(prefix: string, corners: readonly Point[]): Wall[] {
  return corners.map((start, index) =>
    createWall(start, corners[(index + 1) % corners.length]!, { id: `${prefix}-${String(index)}` }),
  )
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
  const project = twoLoopsWithoutRecords()
  return { ...project, roomRecords: [recordOfLoopRoom(loopFloor(GROUND_FLOOR_ID))] }
}

/** A dispatcher over every project command, the way the application wires it. */
export function dispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = registerAllProjectCommands(
    new CommandRegistry<Project, ProjectCommandMap>(),
    BUILTIN_ELEMENT_KINDS,
  )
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

/** The ground floor loop and the upper floor loop, with no record on either. */
export function twoLoopsWithoutRecords(): Project {
  const project = createEmptyProject({
    name: 'House',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [loopFloor(GROUND_FLOOR_ID), loopFloor(UPPER_FLOOR_ID)] }
}

/** The one room of a floor, derived against the records of the project. */
export function onlyRoomOn(project: Project, floorId: string): PlanRoom {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) throw new Error(`expected floor ${floorId}`)
  const [room] = deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
  if (room === undefined) throw new Error(`expected a room on floor ${floorId}`)
  return room
}

/** Two loop floors with one record on the ground floor room that holds these fields and no others. */
export function twoLoopsWithRecordHolding(fields: RoomOverride): Project {
  const project = twoLoopsWithoutRecords()
  const ground = loopFloor(GROUND_FLOOR_ID)
  return { ...project, roomRecords: [{ ...recordOfLoopRoom(ground), ...fields }] }
}

/** A target for the ground floor room that names a record id the project does not hold yet. */
export function newRecordTarget(project: Project): RoomTarget {
  return { roomId: onlyRoomOn(project, GROUND_FLOOR_ID).id, recordId: NEW_RECORD_ID }
}
