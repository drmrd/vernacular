import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { PlanRoom } from '../topology/wall-face-records'
import { removeElements } from './handlers/element-commands'
import { addWall } from './handlers/wall-commands'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  PARLOR_RECORD_ID,
  twoLoopsWithOneRecord,
  WEST_HALF_POINT,
} from './testing/room-record-fixtures'

const ROW_FLOOR_ID = 'row'
const ROW_WIDTH_MM = 9000
const ROW_DEPTH_MM = 3000
const FIRST_PARTITION_X = 3000
const SECOND_PARTITION_X = 6000
const END_ROOM_POINT: Point = { x: 1500, y: 1500 }
const NEIGHBOR_ROOM_POINT: Point = { x: 4500, y: 1500 }
const END_ROOM_NAME = 'Pantry'
const END_WALL_ID = `${ROW_FLOOR_ID}-west`

function roomsOf(project: Project, floor: Floor): readonly PlanRoom[] {
  return deriveFloorPlanGeometry(floor, { records: project.roomRecords }).rooms
}

function roomHolding(project: Project, floorId: string, point: Point): PlanRoom | undefined {
  const floor = project.floors.find((candidate) => candidate.id === floorId)
  if (floor === undefined) throw new Error(`expected floor ${floorId}`)
  return roomsOf(project, floor).find((room) => pointInPolygon(point, room.clearPolygon))
}

/** Three rooms side by side under one long south wall, the west room named. */
function rowOfThreeRoomsWithNamedEnd(): Project {
  const southWest = { x: 0, y: 0 }
  const southEast = { x: ROW_WIDTH_MM, y: 0 }
  const northEast = { x: ROW_WIDTH_MM, y: ROW_DEPTH_MM }
  const northWest = { x: 0, y: ROW_DEPTH_MM }
  const partition = (x: number, name: string) =>
    createWall({ x, y: 0 }, { x, y: ROW_DEPTH_MM }, { id: `${ROW_FLOOR_ID}-${name}` })
  const floor = createFloor(ROW_FLOOR_ID, {
    id: ROW_FLOOR_ID,
    walls: [
      createWall(southWest, southEast, { id: `${ROW_FLOOR_ID}-south` }),
      createWall(southEast, northEast, { id: `${ROW_FLOOR_ID}-east` }),
      createWall(northEast, northWest, { id: `${ROW_FLOOR_ID}-north` }),
      createWall(northWest, southWest, { id: END_WALL_ID }),
      partition(FIRST_PARTITION_X, 'first-partition'),
      partition(SECOND_PARTITION_X, 'second-partition'),
    ],
  })
  const endRoom = deriveFloorPlanGeometry(floor).rooms.find((room) =>
    pointInPolygon(END_ROOM_POINT, room.clearPolygon),
  )
  if (endRoom === undefined) throw new Error('expected a room at the west end of the row')
  const record: RoomRecord = {
    id: PARLOR_RECORD_ID,
    floorId: ROW_FLOOR_ID,
    boundary: endRoom.faces.map(({ wallId, side }) => ({ wallId, side })),
    anchor: END_ROOM_POINT,
    name: END_ROOM_NAME,
  }
  const project = createEmptyProject({
    name: 'Row house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.1.0',
  })
  return { ...project, floors: [floor], roomRecords: [record] }
}

describe('room records through wall edits', () => {
  it('keeps the record on the main part when a partition cuts off a closet holding the anchor', () => {
    const project = twoLoopsWithOneRecord()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: 1000 }, { x: 1000, y: 1000 }))
    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x: 1000, y: 1000 }, { x: 1000, y: 0 }))

    const closet = roomHolding(project, GROUND_FLOOR_ID, WEST_HALF_POINT)
    const mainPart = roomHolding(project, GROUND_FLOOR_ID, { x: 2500, y: 1500 })
    expect(mainPart?.recordId).toBe(PARLOR_RECORD_ID)
    expect(closet?.recordId).toBeUndefined()
  })

  it('gives the record to the half that holds the anchor when a partition crosses the full room', () => {
    const project = twoLoopsWithOneRecord()

    dispatcherFor(project).dispatch(drawPartition())

    const westHalf = roomHolding(project, GROUND_FLOOR_ID, WEST_HALF_POINT)
    const eastHalf = roomHolding(project, GROUND_FLOOR_ID, { x: 3000, y: 1500 })
    expect(westHalf?.recordId).toBe(PARLOR_RECORD_ID)
    expect(eastHalf?.recordId).toBeUndefined()
  })

  it('does not give the record to a neighbor when the outside wall of its room is deleted', () => {
    const project = rowOfThreeRoomsWithNamedEnd()

    dispatcherFor(project).dispatch(removeElements([{ kind: 'wall', id: END_WALL_ID }]))

    const neighbor = roomHolding(project, ROW_FLOOR_ID, NEIGHBOR_ROOM_POINT)
    expect(neighbor).toBeDefined()
    expect(neighbor?.recordId).toBeUndefined()
    expect(project.roomRecords?.map(({ id }) => id)).toEqual([PARLOR_RECORD_ID])
    const boundIds = project.floors.flatMap((floor) =>
      roomsOf(project, floor).map(({ recordId }) => recordId),
    )
    expect(boundIds).not.toContain(PARLOR_RECORD_ID)
  })

  it('binds the record again when a new outside wall closes its room', () => {
    const project = rowOfThreeRoomsWithNamedEnd()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: END_WALL_ID }]))

    dispatcher.dispatch(addWall(ROW_FLOOR_ID, { x: 0, y: ROW_DEPTH_MM }, { x: 0, y: 0 }))

    const endRoom = roomHolding(project, ROW_FLOOR_ID, END_ROOM_POINT)
    expect(endRoom?.recordId).toBe(PARLOR_RECORD_ID)
  })
})
