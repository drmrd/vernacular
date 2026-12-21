import { describe, expect, it } from 'vitest'
import { pointInPolygon } from '../geometry/polygon'
import { createEmptyProject, createFloor, createWall } from '../model/factories'
import type { Floor, Point, Project, RoomFaceRef, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import type { PlanRoom } from '../topology/wall-face-records'
import { removeElements } from './handlers/element-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { addWall } from './handlers/wall-commands'
import type { Dispatcher } from './dispatcher'
import type { ProjectCommandMap } from './project-command-map'
import {
  GROUND_FLOOR_ID,
  dispatcherFor,
  drawPartition,
  loopFloor,
  onlyRoomOn,
  twoLoopsWithoutRecords,
} from './testing/room-record-fixtures'

const ROOM_NAME = 'Parlor'
const WIDTH_MM = 4000
const DEPTH_MM = 3000
const WEST_HALF_POINT: Point = { x: 500, y: 1500 }
const EAST_HALF_POINT: Point = { x: 3500, y: 1500 }
const TURN_DEGREES = 30
const HALF_TURN_DEGREES = 180

interface NamedLoop {
  readonly project: Project
  readonly dispatcher: Dispatcher<Project, ProjectCommandMap>
}

/** Names the only room of a floor through the dispatcher, so the record carries the app's anchor. */
function namedLoop(floor: Floor = loopFloor(GROUND_FLOOR_ID)): NamedLoop {
  const project: Project = { ...twoLoopsWithoutRecords(), floors: [floor] }
  const dispatcher = dispatcherFor(project)
  dispatcher.dispatch(setRoomName(roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID)), ROOM_NAME))
  return { project, dispatcher }
}

function geometryOf(project: Project, floorId: string = GROUND_FLOOR_ID) {
  const floor = project.floors.find(({ id }) => id === floorId)
  if (floor === undefined) throw new Error(`expected floor ${floorId}`)
  return deriveFloorPlanGeometry(floor, { records: project.roomRecords })
}

function namedRooms(project: Project, floorId: string = GROUND_FLOOR_ID): PlanRoom[] {
  return geometryOf(project, floorId).rooms.filter(({ name }) => name === ROOM_NAME)
}

function roomHolding(project: Project, point: Point): PlanRoom | undefined {
  return geometryOf(project).rooms.find((room) => pointInPolygon(point, room.clearPolygon))
}

function onlyRecord(project: Project): RoomRecord {
  const [record] = project.roomRecords ?? []
  if (record === undefined) throw new Error('expected a room record')
  return record
}

function faceKeys(faces: readonly RoomFaceRef[]): string[] {
  return faces.map(({ wallId, side }) => `${wallId}:${side}`).sort()
}

function expectTheNameOnExactlyOneRoom(project: Project): PlanRoom {
  const named = namedRooms(project)
  expect(named).toHaveLength(1)
  expect(geometryOf(project).setAside.unboundRecordIds).toEqual([])
  return named[0]!
}

/** The loop turned about its south-west corner, with the ids of `loopFloor`. */
function turnedLoop(): Floor {
  const radians = (TURN_DEGREES * Math.PI) / HALF_TURN_DEGREES
  const turn = ({ x, y }: Point): Point => ({
    x: x * Math.cos(radians) - y * Math.sin(radians),
    y: x * Math.sin(radians) + y * Math.cos(radians),
  })
  const corners = [
    { x: 0, y: 0 },
    { x: WIDTH_MM, y: 0 },
    { x: WIDTH_MM, y: DEPTH_MM },
    { x: 0, y: DEPTH_MM },
  ].map(turn)
  const [southWest, southEast, northEast, northWest] = corners as [Point, Point, Point, Point]
  return createFloor(GROUND_FLOOR_ID, {
    id: GROUND_FLOOR_ID,
    walls: [
      createWall(southWest, southEast, { id: `${GROUND_FLOOR_ID}-south` }),
      createWall(southEast, northEast, { id: `${GROUND_FLOOR_ID}-east` }),
      createWall(northEast, northWest, { id: `${GROUND_FLOOR_ID}-north` }),
      createWall(northWest, southWest, { id: `${GROUND_FLOOR_ID}-west` }),
    ],
  })
}

describe('a named room divided by a partition that covers its anchor', () => {
  it('keeps the name on one half when a partition is drawn through the center of a named room', () => {
    const { project, dispatcher } = namedLoop()

    dispatcher.dispatch(drawPartition())

    const named = expectTheNameOnExactlyOneRoom(project)
    const record = onlyRecord(project)
    expect(pointInPolygon(record.anchor!, named.clearPolygon)).toBe(true)
    expect(faceKeys(record.boundary)).toEqual(faceKeys(named.faces))
  })

  it.each([
    { partitionX: 2030, keeper: 'west', at: WEST_HALF_POINT },
    { partitionX: 1950, keeper: 'east', at: EAST_HALF_POINT },
  ])(
    'keeps the name on the larger half when the partition at $partitionX covers the anchor off center',
    ({ partitionX, at }) => {
      const { project, dispatcher } = namedLoop()

      dispatcher.dispatch(
        addWall(GROUND_FLOOR_ID, { x: partitionX, y: 0 }, { x: partitionX, y: DEPTH_MM }),
      )

      const named = expectTheNameOnExactlyOneRoom(project)
      expect(named.id).toBe(roomHolding(project, at)?.id)
    },
  )

  it('keeps the name on one half for a partition across the other axis', () => {
    const { project, dispatcher } = namedLoop()

    dispatcher.dispatch(
      addWall(GROUND_FLOOR_ID, { x: 0, y: DEPTH_MM / 2 }, { x: WIDTH_MM, y: DEPTH_MM / 2 }),
    )

    expectTheNameOnExactlyOneRoom(project)
  })

  it('keeps the name on one half of a turned room', () => {
    const { project, dispatcher } = namedLoop(turnedLoop())
    const [south, , north] = turnedLoop().walls
    const midpoint = (from: Point, to: Point): Point => ({
      x: (from.x + to.x) / 2,
      y: (from.y + to.y) / 2,
    })

    dispatcher.dispatch(
      addWall(
        GROUND_FLOOR_ID,
        midpoint(south!.start, south!.end),
        midpoint(north!.start, north!.end),
      ),
    )

    expectTheNameOnExactlyOneRoom(project)
  })

  it('keeps the name through a second partition over the moved anchor', () => {
    const { project, dispatcher } = namedLoop()
    dispatcher.dispatch(drawPartition())
    expectTheNameOnExactlyOneRoom(project)
    const { x } = onlyRecord(project).anchor!

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x, y: 0 }, { x, y: DEPTH_MM }))

    expectTheNameOnExactlyOneRoom(project)
  })

  it('undoes and redoes a partition through the center exactly', () => {
    const { project, dispatcher } = namedLoop()
    const recordsBefore = structuredClone(project.roomRecords)

    dispatcher.dispatch(drawPartition())
    expectTheNameOnExactlyOneRoom(project)
    const recordsAfter = structuredClone(project.roomRecords)
    dispatcher.undo()
    expect(project.roomRecords).toEqual(recordsBefore)
    dispatcher.redo()

    expect(project.roomRecords).toEqual(recordsAfter)
    expect(recordsAfter).not.toEqual(recordsBefore)
  })
})

describe('a named room with an inner wall loop that covers its anchor', () => {
  const INNER_LEFT_MM = 1000
  const INNER_TOP_MM = 1000

  it('keeps the name on the outer room when an inner loop draws a wall through the anchor', () => {
    const { project, dispatcher } = namedLoop()
    const { x, y } = onlyRecord(project).anchor!
    const corners: Point[] = [
      { x: INNER_LEFT_MM, y: INNER_TOP_MM },
      { x, y: INNER_TOP_MM },
      { x, y: y + y - INNER_TOP_MM },
      { x: INNER_LEFT_MM, y: y + y - INNER_TOP_MM },
    ]

    corners.forEach((from, index) => {
      dispatcher.dispatch(addWall(GROUND_FLOOR_ID, from, corners[(index + 1) % corners.length]!))
    })

    const named = expectTheNameOnExactlyOneRoom(project)
    expect(named.wallIds).toContain(`${GROUND_FLOOR_ID}-south`)
    expect(named.holes ?? []).not.toEqual([])
  })
})

describe('a migrated name at the first edit', () => {
  function migratedLoop(): Project {
    const boundary: RoomFaceRef[] = ['south', 'east', 'north', 'west'].map((name) => ({
      wallId: `${GROUND_FLOOR_ID}-${name}`,
    }))
    const record: RoomRecord = {
      id: 'migrated-parlor',
      floorId: GROUND_FLOOR_ID,
      boundary,
      name: ROOM_NAME,
    }
    return { ...twoLoopsWithoutRecords(), roomRecords: [record] }
  }

  it('keeps a migrated name when the first edit is a partition through the center', () => {
    const project = migratedLoop()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(drawPartition())

    expectTheNameOnExactlyOneRoom(project)
    dispatcher.undo()
    const restored = onlyRecord(project)
    expect(restored.anchor).toBeUndefined()
    expect(restored.boundary.every(({ side }) => side === undefined)).toBe(true)
  })
})

describe('a named room that loses its end wall', () => {
  const ROW_FLOOR_ID = 'row'
  const ROW_WIDTH_MM = 9000
  const PARTITION_XS = [3000, 6000]
  const END_ROOM_POINT: Point = { x: 1500, y: 1500 }
  const END_WALL_ID = `${ROW_FLOOR_ID}-west`

  function rowOfThreeRooms(): Project {
    const southWest = { x: 0, y: 0 }
    const southEast = { x: ROW_WIDTH_MM, y: 0 }
    const northEast = { x: ROW_WIDTH_MM, y: DEPTH_MM }
    const northWest = { x: 0, y: DEPTH_MM }
    const partitions = PARTITION_XS.map((x) =>
      createWall({ x, y: 0 }, { x, y: DEPTH_MM }, { id: `${ROW_FLOOR_ID}-partition-${x}` }),
    )
    const floor = createFloor(ROW_FLOOR_ID, {
      id: ROW_FLOOR_ID,
      walls: [
        createWall(southWest, southEast, { id: `${ROW_FLOOR_ID}-south` }),
        createWall(southEast, northEast, { id: `${ROW_FLOOR_ID}-east` }),
        createWall(northEast, northWest, { id: `${ROW_FLOOR_ID}-north` }),
        createWall(northWest, southWest, { id: END_WALL_ID }),
        ...partitions,
      ],
    })
    const base = createEmptyProject({
      name: 'Row house',
      units: 'metric',
      period: 'victorian',
      appVersion: '0.1.0',
    })
    return { ...base, floors: [floor] }
  }

  function namedEndRoomOf(
    project: Project,
    dispatcher: Dispatcher<Project, ProjectCommandMap>,
  ): void {
    const endRoom = deriveFloorPlanGeometry(project.floors[0]!).rooms.find((room) =>
      pointInPolygon(END_ROOM_POINT, room.clearPolygon),
    )
    if (endRoom === undefined) throw new Error('expected a room at the west end of the row')
    dispatcher.dispatch(setRoomName(roomTarget(endRoom), ROOM_NAME))
  }

  it('leaves the name unbound when the end wall of a named room is deleted', () => {
    const project = rowOfThreeRooms()
    const dispatcher = dispatcherFor(project)
    namedEndRoomOf(project, dispatcher)
    const recordBefore = structuredClone(onlyRecord(project))

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: END_WALL_ID }]))

    expect(namedRooms(project, ROW_FLOOR_ID)).toEqual([])
    expect(geometryOf(project, ROW_FLOOR_ID).setAside.unboundRecordIds).toEqual([recordBefore.id])
    expect(onlyRecord(project).anchor).toEqual(recordBefore.anchor)

    dispatcher.dispatch(addWall(ROW_FLOOR_ID, { x: 0, y: DEPTH_MM }, { x: 0, y: 0 }))

    expect(namedRooms(project, ROW_FLOOR_ID)).toHaveLength(1)
  })
})
