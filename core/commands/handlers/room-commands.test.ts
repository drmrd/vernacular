import { describe, it, expect } from 'vitest'
import { pointInPolygon } from '../../geometry/polygon'
import type { Point } from '../../index'
import type { Project, RoomRecord } from '../../model/types'
import { CommandRegistry } from '../command-registry'
import { Dispatcher } from '../dispatcher'
import type { ProjectCommandMap } from '../project-command-map'
import {
  GROUND_FLOOR_ID,
  NEW_RECORD_ID,
  newRecordTarget,
  onlyRoomOn,
  PARLOR_RECORD_ID,
  sideLessRecordOn,
  twoLoopsWithoutRecords,
  twoLoopsWithRecordHolding,
  UPPER_FLOOR_ID,
} from '../testing/room-record-fixtures'
import {
  registerRoomCommands,
  roomTarget,
  setRoomCustomPolygon,
  setRoomName,
  setRoomPurpose,
} from './room-commands'

const SIBLING_NAME = 'Attic'

const POLYGON_MIN = 0
const POLYGON_MAX = 1000
const CUSTOM_POLYGON: Point[] = [
  { x: POLYGON_MIN, y: POLYGON_MIN },
  { x: POLYGON_MAX, y: POLYGON_MIN },
  { x: POLYGON_MAX, y: POLYGON_MAX },
  { x: POLYGON_MIN, y: POLYGON_MAX },
]

function roomCommandDispatcherFor(project: Project): Dispatcher<Project, ProjectCommandMap> {
  const registry = new CommandRegistry<Project, ProjectCommandMap>()
  registerRoomCommands(registry)
  return new Dispatcher(project, registry)
}

function recordNamed(project: Project, id: string): RoomRecord | undefined {
  return project.roomRecords?.find((record) => record.id === id)
}

function withNamedSiblingOnUpperFloor(project: Project): Project {
  const sibling = { ...sideLessRecordOn(UPPER_FLOOR_ID), name: SIBLING_NAME }
  return { ...project, roomRecords: [...(project.roomRecords ?? []), sibling] }
}

describe('roomTarget', () => {
  it('keeps the record id of a room that has a record', () => {
    expect(roomTarget({ id: 'room:record:parlor', recordId: 'parlor' })).toEqual({
      roomId: 'room:record:parlor',
      recordId: 'parlor',
    })
  })

  it('gives a room that has no record a fresh record id each time', () => {
    const first = roomTarget({ id: 'room:faces:g-south' })
    const second = roomTarget({ id: 'room:faces:g-south' })

    expect(first.roomId).toBe('room:faces:g-south')
    expect(first.recordId).not.toBe('')
    expect(second.recordId).not.toBe(first.recordId)
  })
})

describe('setRoomName', () => {
  it('creates a record with the target id, bound to the room it names', () => {
    const project = twoLoopsWithoutRecords()
    const room = onlyRoomOn(project, GROUND_FLOOR_ID)

    roomCommandDispatcherFor(project).dispatch(setRoomName(newRecordTarget(project), 'Kitchen'))

    const record = recordNamed(project, NEW_RECORD_ID)
    expect(record).toMatchObject({
      floorId: GROUND_FLOOR_ID,
      name: 'Kitchen',
      boundary: room.faces,
    })
    expect(record?.anchor).toBeDefined()
    expect(pointInPolygon(record?.anchor as Point, room.clearPolygon)).toBe(true)
    expect(onlyRoomOn(project, GROUND_FLOOR_ID).recordId).toBe(NEW_RECORD_ID)
  })

  it('gives the record the same id when the command is undone and redone', () => {
    const project = twoLoopsWithoutRecords()
    const dispatcher = roomCommandDispatcherFor(project)
    dispatcher.dispatch(setRoomName(newRecordTarget(project), 'Kitchen'))

    dispatcher.undo()
    dispatcher.redo()

    expect(project.roomRecords?.map((record) => record.id)).toEqual([NEW_RECORD_ID])
  })

  it('leaves the room without a record on undo when it had none before', () => {
    const project = twoLoopsWithoutRecords()
    const dispatcher = roomCommandDispatcherFor(project)
    dispatcher.dispatch(setRoomName(newRecordTarget(project), 'Kitchen'))

    dispatcher.undo()

    expect(project.roomRecords ?? []).toEqual([])
  })

  it('renames a room through its record while leaving a sibling record untouched', () => {
    const project = withNamedSiblingOnUpperFloor(twoLoopsWithRecordHolding({ name: 'Kitchen' }))
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomName(target, 'Scullery'))

    expect(project.roomRecords).toHaveLength(2)
    expect(recordNamed(project, PARLOR_RECORD_ID)?.name).toBe('Scullery')
    expect(recordNamed(project, sideLessRecordOn(UPPER_FLOOR_ID).id)?.name).toBe(SIBLING_NAME)
  })

  it('restores the prior name on undo when a record existed before', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const dispatcher = roomCommandDispatcherFor(project)
    dispatcher.dispatch(setRoomName(roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID)), 'Scullery'))

    dispatcher.undo()

    expect(recordNamed(project, PARLOR_RECORD_ID)?.name).toBe('Kitchen')
  })
})

describe('setRoomCustomPolygon', () => {
  it('creates a record holding the polygon when the room has none', () => {
    const project = twoLoopsWithoutRecords()

    roomCommandDispatcherFor(project).dispatch(
      setRoomCustomPolygon(newRecordTarget(project), CUSTOM_POLYGON),
    )

    expect(recordNamed(project, NEW_RECORD_ID)?.customPolygon).toEqual(CUSTOM_POLYGON)
  })

  it('sets the polygon while preserving the name on the record', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomCustomPolygon(target, CUSTOM_POLYGON))

    expect(recordNamed(project, PARLOR_RECORD_ID)?.name).toBe('Kitchen')
    expect(recordNamed(project, PARLOR_RECORD_ID)?.customPolygon).toEqual(CUSTOM_POLYGON)
  })

  it('restores the prior record on undo', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))
    const dispatcher = roomCommandDispatcherFor(project)
    dispatcher.dispatch(setRoomCustomPolygon(target, CUSTOM_POLYGON))

    dispatcher.undo()

    expect(recordNamed(project, PARLOR_RECORD_ID)?.name).toBe('Kitchen')
    expect(recordNamed(project, PARLOR_RECORD_ID)?.customPolygon).toBeUndefined()
  })
})

describe('clearing the last field of a room record', () => {
  it('removes the record', () => {
    const project = twoLoopsWithRecordHolding({ purpose: 'kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomPurpose(target, undefined))

    expect(project.roomRecords ?? []).toEqual([])
    expect(onlyRoomOn(project, GROUND_FLOOR_ID).recordId).toBeUndefined()
  })

  it('keeps the record while another field is set', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen', purpose: 'kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))

    roomCommandDispatcherFor(project).dispatch(setRoomPurpose(target, undefined))

    expect(recordNamed(project, PARLOR_RECORD_ID)).toMatchObject({ name: 'Kitchen' })
    expect(recordNamed(project, PARLOR_RECORD_ID)?.purpose).toBeUndefined()
  })

  it('brings the record back on undo', () => {
    const project = twoLoopsWithRecordHolding({ purpose: 'kitchen' })
    const target = roomTarget(onlyRoomOn(project, GROUND_FLOOR_ID))
    const dispatcher = roomCommandDispatcherFor(project)
    dispatcher.dispatch(setRoomPurpose(target, undefined))

    dispatcher.undo()

    expect(recordNamed(project, PARLOR_RECORD_ID)?.purpose).toBe('kitchen')
  })
})

describe('a clear on a room that has no record', () => {
  it('clearing a field of a room with no record leaves roomRecords as it was', () => {
    const absent = twoLoopsWithoutRecords()
    roomCommandDispatcherFor(absent).dispatch(setRoomPurpose(newRecordTarget(absent), undefined))
    expect(absent.roomRecords).toBeUndefined()

    const listed = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const recordsBefore = structuredClone(listed.roomRecords)
    const upperRoom = onlyRoomOn(listed, UPPER_FLOOR_ID)
    const target = roomTarget({ id: upperRoom.id, recordId: NEW_RECORD_ID })
    roomCommandDispatcherFor(listed).dispatch(setRoomPurpose(target, undefined))
    expect(listed.roomRecords).toEqual(recordsBefore)
  })
})

describe('a room command whose target names no room', () => {
  it('a room command whose target names no room is rejected and leaves the records as they were', () => {
    const project = twoLoopsWithRecordHolding({ name: 'Kitchen' })
    const recordsBefore = structuredClone(project.roomRecords)
    const stranger = roomTarget({ id: 'room:faces:nowhere', recordId: NEW_RECORD_ID })
    let thrown: unknown

    expect(() => {
      try {
        roomCommandDispatcherFor(project).dispatch(setRoomName(stranger, 'Kitchen'))
      } catch (error) {
        thrown = error
        throw error
      }
    }).toThrow(/rolled back/)

    expect((thrown as Error).cause).toEqual(
      expect.objectContaining({ message: expect.stringContaining('No room has the id') }),
    )
    expect(project.roomRecords).toEqual(recordsBefore)
  })
})
