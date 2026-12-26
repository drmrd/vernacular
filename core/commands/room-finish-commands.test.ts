import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { roomSurfaceKey, roomSurfaceRef, solidTreatment } from '../model/paint'
import { resolveSurfacePaint } from '../paint/resolve-surface-paint'
import { NO_CHANGES } from './change-set'
import { removeElements } from './handlers/element-commands'
import { assignSurfaceTreatment, clearSurfacePaint } from './handlers/paint-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import {
  LEFT_POINT,
  leftRoomSession,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from './testing/room-finish-fixtures'
import {
  dispatcherFor,
  drawPartition,
  GROUND_FLOOR_ID,
  UPPER_FLOOR_ID,
} from './testing/room-record-fixtures'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const OAK = solidTreatment(colorFromHex('#c8b89a'), 'matte')
const SLATE = solidTreatment(colorFromHex('#5f6b73'), 'matte')

/** A two room project with a dispatcher over it, and a command for the floor of the left room. */
function leftFloorSetup() {
  const project = twoRoomProject()
  const command = assignSurfaceTreatment(roomSurfaceAt(project, LEFT_POINT), SAGE)
  return { project, command, dispatcher: dispatcherFor(project) }
}

describe('the first finish on one room', () => {
  it('changes the paint and the room records, and nothing else', () => {
    const { command, dispatcher } = leftFloorSetup()

    const outcome = dispatcher.dispatch(command)

    if (outcome.status !== 'applied') throw new Error(`expected applied, got ${outcome.status}`)
    const parts = [...outcome.changes.parts].sort()
    expect({ ...outcome.changes, parts }).toEqual({
      ...NO_CHANGES,
      parts: ['paint', 'roomRecords'],
    })
  })

  it('stores one record for the room, with the id of the command and no field', () => {
    const { project, command, dispatcher } = leftFloorSetup()

    dispatcher.dispatch(command)

    const records = project.roomRecords ?? []
    expect(records).toHaveLength(1)
    expect(records[0]?.id).toBe(command.params.room?.recordId)
    expect(records[0]?.floorId).toBe(GROUND_FLOOR_ID)
    expect(Object.keys(records[0] ?? {}).sort()).toEqual(['anchor', 'boundary', 'floorId', 'id'])
    expect(project.paint).toEqual({ [command.params.key]: SAGE })
  })

  it('shows in that room and not in its neighbor', () => {
    const { project, command, dispatcher } = leftFloorSetup()

    dispatcher.dispatch(command)

    const left = roomNodeAt(project, LEFT_POINT)
    expect(left.recordId).toEqual(expect.any(String))
    expect(left.recordId).toBe(command.params.room?.recordId)
    expect(roomNodeAt(project, RIGHT_POINT).recordId).toBeUndefined()
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, LEFT_POINT))).toEqual(SAGE)
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, RIGHT_POINT))).toBeUndefined()
  })
})

describe('the history of the first finish on one room', () => {
  it('takes the finish and the record back in one undo step', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    const formerId = roomNodeAt(project, LEFT_POINT).id
    dispatcher.dispatch(command)
    expect(roomNodeAt(project, LEFT_POINT).id).not.toBe(formerId)

    dispatcher.undo()

    expect(project.paint).toBeUndefined()
    expect(project.roomRecords).toBeUndefined()
    expect(roomNodeAt(project, LEFT_POINT).id).toBe(formerId)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('gives the same record id and key again on redo', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    dispatcher.dispatch(command)
    dispatcher.undo()

    dispatcher.redo()

    const recordId = command.params.room?.recordId
    expect(project.roomRecords?.map(({ id }) => id)).toEqual([recordId])
    expect(Object.keys(project.paint ?? {})).toEqual([command.params.key])
  })

  it('gives equal documents from one command on two copies', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    const copy = structuredClone(project)

    dispatcher.dispatch(command)
    dispatcherFor(copy).dispatch(command)

    expect(copy.roomRecords).toHaveLength(1)
    expect(copy).toEqual(project)
  })
})

describe('undo and the finishes of two rooms', () => {
  it('takes back the second finish and leaves the first as it was', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    dispatcher.dispatch(command)
    const { roomRecords, paint } = structuredClone(project)
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))

    dispatcher.undo()

    expect(project.roomRecords).toEqual(roomRecords)
    expect(project.paint).toEqual(paint)
  })
})

describe('a finish on a room of the upper story', () => {
  it('stores the record on that story and shows the finish in that room', () => {
    const project = twoRoomProject()
    const upperFloorNow = () =>
      roomSurfaceRef('room-floor', roomNodeAt(project, LEFT_POINT, UPPER_FLOOR_ID))

    dispatcherFor(project).dispatch(assignSurfaceTreatment(upperFloorNow(), SAGE))

    expect(project.roomRecords?.map(({ floorId }) => floorId)).toEqual([UPPER_FLOOR_ID])
    expect(resolveSurfacePaint(project, upperFloorNow())).toEqual(SAGE)
  })
})

describe('finishes on rooms and on the story', () => {
  it('uses the record a room already has and keeps its name', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    const unnamed = roomNodeAt(project, LEFT_POINT)
    dispatcher.dispatch(setRoomName(roomTarget(unnamed), 'Parlor'))
    const recordId = roomNodeAt(project, LEFT_POINT).recordId ?? ''

    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, LEFT_POINT), SAGE))

    expect(project.roomRecords).toEqual([expect.objectContaining({ id: recordId, name: 'Parlor' })])
    expect(project.paint).toEqual({ [roomSurfaceKey('room-floor', recordId)]: SAGE })
  })

  it('keeps one record for the floor and the ceiling of one room', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    dispatcher.dispatch(command)

    const ceiling = roomSurfaceAt(project, LEFT_POINT, 'room-ceiling')
    dispatcher.dispatch(assignSurfaceTreatment(ceiling, OAK))

    expect(project.roomRecords).toHaveLength(1)
    const recordId = project.roomRecords?.[0]?.id ?? ''
    expect(project.paint).toEqual({
      [roomSurfaceKey('room-floor', recordId)]: SAGE,
      [roomSurfaceKey('room-ceiling', recordId)]: OAK,
    })
  })

  it('keeps a record and a finish of its own for each of two rooms', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    dispatcher.dispatch(command)

    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))

    expect(project.roomRecords).toHaveLength(2)
    expect(Object.keys(project.paint ?? {})).toHaveLength(2)
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, LEFT_POINT))).toEqual(SAGE)
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, RIGHT_POINT))).toEqual(OAK)
  })

  it('creates no record for a finish on the whole story', () => {
    const project = twoRoomProject()
    const story = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const

    dispatcherFor(project).dispatch(assignSurfaceTreatment(story, SAGE))

    expect(project.paint).toEqual({ [`floor:${GROUND_FLOOR_ID}`]: SAGE })
    expect(project.roomRecords).toBeUndefined()
  })
})

describe('a finish command for a room that has changed since', () => {
  it('leaves the first finish when a second command predates the record', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    const late = assignSurfaceTreatment(roomSurfaceAt(project, LEFT_POINT), OAK)

    const first = dispatcher.dispatch(command)
    const second = dispatcher.dispatch(late)

    expect(first.status).toBe('applied')
    expect(second.status).toBe('unchanged')
    expect(project.roomRecords).toHaveLength(1)
    expect(Object.keys(project.paint ?? {})).toHaveLength(1)
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, LEFT_POINT))).toEqual(SAGE)
  })

  it('writes nothing when undo has removed the record it was built from', () => {
    const { project, command, dispatcher } = leftFloorSetup()
    dispatcher.dispatch(command)
    const late = assignSurfaceTreatment(roomSurfaceAt(project, LEFT_POINT), OAK)
    dispatcher.undo()

    const outcome = dispatcher.dispatch(late)

    expect(outcome.status).toBe('unchanged')
    expect(project.paint).toBeUndefined()
    expect(project.roomRecords).toBeUndefined()
  })

  it('changes nothing when it names a stored room under a record id that is not stored', () => {
    const { project, dispatcher, room, finish } = leftRoomSession()
    finish(SAGE)
    const stale = roomSurfaceRef('room-floor', { ...room(), recordId: 'not-stored' })
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(assignSurfaceTreatment(stale, OAK))

    expect(outcome.status).toBe('unchanged')
    expect(project).toEqual(before)
  })

  it('changes nothing when the record it names was set aside by a merge of two rooms', () => {
    const { project, dispatcher, finish } = leftRoomSession()
    finish(SAGE)
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
    const late = assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), SLATE)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))
    const merged = structuredClone(project)

    const outcome = dispatcher.dispatch(late)

    expect(outcome.status).toBe('unchanged')
    expect(project).toEqual(merged)
    dispatcher.dispatch(drawPartition())
    expect(resolveSurfacePaint(project, roomSurfaceAt(project, RIGHT_POINT))).toEqual(OAK)
  })

  it('changes nothing when it names a room with no record under the id of a record set aside', () => {
    const { project, dispatcher, room, finish } = leftRoomSession()
    finish(SAGE)
    const { recordId = '' } = room()
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: `${GROUND_FLOOR_ID}-west` }]))
    const { id } = roomNodeAt(project, RIGHT_POINT)
    const mixed = roomSurfaceRef('room-floor', { id, floorId: GROUND_FLOOR_ID, recordId })
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(assignSurfaceTreatment(mixed, OAK))

    expect(outcome.status).toBe('unchanged')
    expect(project).toEqual(before)
  })

  it('removes the finish of a record that was set aside by a merge of two rooms', () => {
    const { project, dispatcher, finish } = leftRoomSession()
    finish(SAGE)
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
    const late = clearSurfacePaint(roomSurfaceAt(project, RIGHT_POINT))
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))

    dispatcher.dispatch(late)

    expect(project.roomRecords).toHaveLength(1)
    expect(Object.values(project.paint ?? {})).toEqual([SAGE])
  })

  it('changes nothing when neither its room nor its record exists', () => {
    const project = twoRoomProject()
    const gone = roomSurfaceRef('room-floor', { id: 'room:faces:gone', floorId: GROUND_FLOOR_ID })

    const outcome = dispatcherFor(project).dispatch(assignSurfaceTreatment(gone, SAGE))

    expect(outcome.status).toBe('unchanged')
    expect(project.paint).toBeUndefined()
    expect(project.roomRecords).toBeUndefined()
  })
})
