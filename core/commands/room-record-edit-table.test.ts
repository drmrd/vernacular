import { describe, expect, it } from 'vitest'
import { createWall } from '../model/factories'
import type { Point, Project, RoomOverride, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { holdsAnchor } from '../topology/room-records'
import { removeElements, translateElements } from './handlers/element-commands'
import { roomTarget, setRoomPurpose } from './handlers/room-commands'
import { rotateEntities } from './handlers/transform-commands'
import { addWall, moveWallEndpoint } from './handlers/wall-commands'
import {
  PARTITION_END,
  PARTITION_START,
  WEST_HALF_POINT,
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
  loopFloor,
  onlyRoomOn,
  twoLoopsWithSideLessRecords,
  twoLoopsWithoutRecords,
  PARLOR_RECORD_ID,
  dispatcherFor,
  twoLoopsWithOneRecord,
} from './testing/room-record-fixtures'

const WALL_IDS = ['south', 'east', 'north', 'west'].map((name) => `${GROUND_FLOOR_ID}-${name}`)
const WALL_REFS = WALL_IDS.map((id) => ({ kind: 'wall', id }))
const STUB: readonly [Point, Point] = [
  { x: 2000, y: 0 },
  { x: 2000, y: 800 },
]
const TEE_ACROSS_THE_OUTSIDE: readonly [Point, Point] = [
  { x: 1500, y: -500 },
  { x: 1500, y: 800 },
]
const SHIFT: Point = { x: 10000, y: 5000 }
const QUARTER_TURN = Math.PI / 2
const ORIGIN: Point = { x: 0, y: 0 }
const EAST_SIDE_X = 3000
const ROOM_DEPTH = 3000

function groundGeometry(project: Project) {
  const floor = project.floors.find(({ id }) => id === GROUND_FLOOR_ID)!
  return deriveFloorPlanGeometry(floor, { records: project.roomRecords })
}

function expectParlorOnTheOnlyRoom(project: Project): void {
  const { rooms } = groundGeometry(project)
  expect(rooms).toHaveLength(1)
  expect(rooms[0]!.recordId).toBe(PARLOR_RECORD_ID)
  expect(project.roomRecords?.map(({ id }) => id)).toEqual([PARLOR_RECORD_ID])
  expect(holdsAnchor(rooms[0]!, project.roomRecords![0]!)).toBe(true)
}

describe('a room record through the edits of the room records table', () => {
  it.each([
    ['a stub wall is added', STUB],
    ['a tee wall is added across the outside wall', TEE_ACROSS_THE_OUTSIDE],
  ])('stays on its room when %s', (_, [start, end]) => {
    const project = twoLoopsWithOneRecord()

    dispatcherFor(project).dispatch(addWall(GROUND_FLOOR_ID, start, end))

    expectParlorOnTheOnlyRoom(project)
  })

  it('stays on its room when a wall is deleted and drawn again under a new id', () => {
    const project = twoLoopsWithOneRecord()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: `${GROUND_FLOOR_ID}-west` }]))
    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, { x: 0, y: ROOM_DEPTH }, ORIGIN))

    expectParlorOnTheOnlyRoom(project)
    const redrawn = project.floors.find(({ id }) => id === GROUND_FLOOR_ID)!.walls.at(-1)!
    expect(project.roomRecords![0]!.boundary.map(({ wallId }) => wallId)).toContain(redrawn.id)
  })

  it('stays on its room when a wall is dragged and the room shrinks', () => {
    const project = twoLoopsWithOneRecord()
    const dispatcher = dispatcherFor(project)
    const areaBefore = groundGeometry(project).rooms[0]!.area

    dispatcher.dispatch(
      moveWallEndpoint(GROUND_FLOOR_ID, 'g-east', 'start', { x: EAST_SIDE_X, y: 0 }),
    )
    dispatcher.dispatch(
      moveWallEndpoint(GROUND_FLOOR_ID, 'g-east', 'end', { x: EAST_SIDE_X, y: ROOM_DEPTH }),
    )

    expectParlorOnTheOnlyRoom(project)
    expect(groundGeometry(project).rooms[0]!.area).toBeLessThan(areaBefore)
  })

  it('stays on its room when the whole plan is moved', () => {
    const project = twoLoopsWithOneRecord()

    dispatcherFor(project).dispatch(translateElements(WALL_REFS, SHIFT))

    expectParlorOnTheOnlyRoom(project)
  })

  it('stays on its room when the whole plan is turned a quarter turn', () => {
    const project = twoLoopsWithOneRecord()

    dispatcherFor(project).dispatch(rotateEntities(WALL_IDS, ORIGIN, QUARTER_TURN))

    expectParlorOnTheOnlyRoom(project)
  })

  it('binds to the new room through its anchor when every wall of its room is drawn again', () => {
    const project = twoLoopsWithOneRecord()
    const dispatcher = dispatcherFor(project)

    dispatcher.dispatch(removeElements(WALL_REFS))

    expect(groundGeometry(project).rooms).toEqual([])
    expect(project.roomRecords?.map(({ id }) => id)).toEqual([PARLOR_RECORD_ID])
    const corners: Point[] = [
      ORIGIN,
      { x: 4000, y: 0 },
      { x: 4000, y: ROOM_DEPTH },
      { x: 0, y: ROOM_DEPTH },
    ]
    corners.forEach((corner, index) => {
      dispatcher.dispatch(addWall(GROUND_FLOOR_ID, corner, corners[(index + 1) % corners.length]!))
    })
    expectParlorOnTheOnlyRoom(project)
  })
})

const PARTITION_ID = `${GROUND_FLOOR_ID}-partition`
const EAST_HALF_POINT: Point = { x: 3000, y: 1500 }
const WEST_RECORD_ID = 'west-room'
const EAST_RECORD_ID = 'east-room'

/** A loop divided down the middle, each half holding a record with the fields given for its id. */
function twoRoomsHolding(fieldsOf: (recordId: string) => RoomOverride): Project {
  const project = twoLoopsWithoutRecords()
  const loop = loopFloor(GROUND_FLOOR_ID)
  const floor = {
    ...loop,
    walls: [...loop.walls, createWall(PARTITION_START, PARTITION_END, { id: PARTITION_ID })],
  }
  const { rooms } = deriveFloorPlanGeometry(floor)
  const recordAt = (id: string, anchor: Point): RoomRecord => {
    const room = rooms.find((candidate) => holdsAnchor(candidate, { id, boundary: [], anchor }))!
    return {
      id,
      floorId: GROUND_FLOOR_ID,
      boundary: room.faces.map(({ wallId, side }) => ({ wallId, side })),
      anchor,
      ...fieldsOf(id),
    }
  }
  return {
    ...project,
    floors: [floor, ...project.floors.slice(1)],
    roomRecords: [
      recordAt(WEST_RECORD_ID, WEST_HALF_POINT),
      recordAt(EAST_RECORD_ID, EAST_HALF_POINT),
    ],
  }
}

function twoNamedRooms(): Project {
  return twoRoomsHolding((id) => ({ name: id }))
}

function recordIdAt(project: Project, at: Point): string | undefined {
  const room = groundGeometry(project).rooms.find((candidate) =>
    holdsAnchor(candidate, { id: 'probe', boundary: [], anchor: at }),
  )
  return room?.recordId
}

describe('a room record through a partition between two named rooms', () => {
  it('keeps one record on the merged room and sets the other aside, kept, when it is removed', () => {
    const project = twoNamedRooms()

    dispatcherFor(project).dispatch(removeElements([{ kind: 'wall', id: PARTITION_ID }]))

    const { rooms, setAside } = groundGeometry(project)
    expect(rooms).toHaveLength(1)
    expect(project.roomRecords?.map(({ id }) => id).sort()).toEqual([
      EAST_RECORD_ID,
      WEST_RECORD_ID,
    ])
    expect([rooms[0]!.recordId, ...setAside.unboundRecordIds].sort()).toEqual([
      EAST_RECORD_ID,
      WEST_RECORD_ID,
    ])
    expect(setAside.unboundRecordIds).toHaveLength(1)
  })

  it('gives both rooms their records again when the partition is drawn again', () => {
    const project = twoNamedRooms()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_ID }]))

    dispatcher.dispatch(addWall(GROUND_FLOOR_ID, PARTITION_START, PARTITION_END))

    expect(recordIdAt(project, WEST_HALF_POINT)).toBe(WEST_RECORD_ID)
    expect(recordIdAt(project, EAST_HALF_POINT)).toBe(EAST_RECORD_ID)
    expect(groundGeometry(project).setAside.unboundRecordIds).toEqual([])
  })
})

describe('the room records of two floors through one rotate command', () => {
  it('stay each on the room of its own floor, and one undo gives the earlier records', () => {
    const project = twoLoopsWithSideLessRecords()
    const recordsBefore = structuredClone(project.roomRecords)
    const dispatcher = dispatcherFor(project)
    const wallIds = project.floors.flatMap(({ walls }) => walls.map(({ id }) => id))

    dispatcher.dispatch(rotateEntities(wallIds, ORIGIN, QUARTER_TURN))

    for (const floorId of [GROUND_FLOOR_ID, UPPER_FLOOR_ID]) {
      const room = onlyRoomOn(project, floorId)
      const recordId = `${PARLOR_RECORD_ID}-${floorId}`
      expect(room.recordId).toBe(recordId)
      expect(holdsAnchor(room, project.roomRecords!.find(({ id }) => id === recordId)!)).toBe(true)
    }
    expect(project.roomRecords).not.toEqual(recordsBefore)

    dispatcher.undo()

    expect(project.roomRecords).toEqual(recordsBefore)
  })
})

describe('the record of a room merged from two rooms with a purpose each', () => {
  it('stays, and the room has no purpose, when its purpose, the last field, is cleared', () => {
    const purposes: Record<string, string> = {
      [WEST_RECORD_ID]: 'kitchen',
      [EAST_RECORD_ID]: 'pantry',
    }
    const project = twoRoomsHolding((id) => ({ purpose: purposes[id]! }))
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_ID }]))
    const [merged] = groundGeometry(project).rooms
    const holderId = merged!.recordId!

    dispatcher.dispatch(setRoomPurpose(roomTarget(merged!), undefined))

    expect(groundGeometry(project).rooms[0]!.recordId).toBe(holderId)
    expect(project.roomRecords?.find(({ id }) => id === holderId)?.purpose).toBeUndefined()
    expect(project.roomRecords?.map(({ id }) => id).sort()).toEqual([
      EAST_RECORD_ID,
      WEST_RECORD_ID,
    ])
  })
})
