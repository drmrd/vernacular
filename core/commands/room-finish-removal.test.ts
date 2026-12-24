import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { roomSurfaceKey, roomSurfaceRef, solidTreatment } from '../model/paint'
import type { Project, RoomRecord } from '../model/types'
import { resolveSurfacePaint } from '../paint/resolve-surface-paint'
import { removeElements } from './handlers/element-commands'
import { assignSurfaceTreatment, clearSurfacePaint } from './handlers/paint-commands'
import { roomTarget, setRoomName, setRoomPurpose } from './handlers/room-commands'
import {
  leftRoomSession,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomSurfaceAt,
} from './testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from './testing/room-record-fixtures'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const OAK = solidTreatment(colorFromHex('#c8b89a'), 'matte')
const SLATE = solidTreatment(colorFromHex('#5f6b73'), 'matte')
const NAMESPACE = 'org.example'

function recordIds(project: Project): string[] {
  return (project.roomRecords ?? []).map(({ id }) => id)
}

describe('removing the only finish of a room', () => {
  it('removes the record the finish created and gives the room its former id', () => {
    const { project, room, finish, clear } = leftRoomSession()
    const formerId = room().id
    finish(SAGE)

    clear()

    expect(room().id).toBe(formerId)
    expect(recordIds(project)).toEqual([])
    expect(project.paint).toBeUndefined()
  })

  it('brings the entry and the record back with one undo', () => {
    const { project, dispatcher, finish, clear } = leftRoomSession()
    finish(SAGE)
    const { roomRecords, paint } = structuredClone(project)
    clear()
    expect(recordIds(project)).toEqual([])

    dispatcher.undo()

    expect(project.roomRecords).toEqual(roomRecords)
    expect(project.paint).toEqual(paint)
  })

  it('changes nothing for a room without a record', () => {
    const { project, clear } = leftRoomSession()
    const before = structuredClone(project)

    expect(clear().status).toBe('unchanged')
    expect(project).toEqual(before)
  })
})

describe('removing one of the two finishes of a room', () => {
  it('keeps the record and the ceiling finish when the floor finish goes', () => {
    const { project, finish, clear } = leftRoomSession()
    finish(SAGE)
    finish(OAK, 'room-ceiling')
    const [recordId = ''] = recordIds(project)

    clear()

    expect(recordIds(project)).toEqual([recordId])
    expect(project.paint).toEqual({ [roomSurfaceKey('room-ceiling', recordId)]: OAK })
  })

  it('removes the record when the ceiling finish goes after it', () => {
    const { project, finish, clear } = leftRoomSession()
    finish(SAGE)
    finish(OAK, 'room-ceiling')
    clear()

    clear('room-ceiling')

    expect(recordIds(project)).toEqual([])
    expect(project.paint).toBeUndefined()
  })
})

describe('a record that holds more than a finish', () => {
  it('keeps the record and the name when the finish goes', () => {
    const { project, dispatcher, room, finish, clear } = leftRoomSession()
    dispatcher.dispatch(setRoomName(roomTarget(room()), 'Parlor'))
    finish(SAGE)

    clear()

    expect(project.roomRecords).toEqual([expect.objectContaining({ name: 'Parlor' })])
    expect(project.paint).toBeUndefined()
  })

  it('keeps a record that holds only extensions', () => {
    const first = leftRoomSession()
    first.finish(SAGE)
    const extensions = { [NAMESPACE]: { note: 'kept' } }
    const roomRecords = (first.project.roomRecords ?? []).map(
      (record): RoomRecord => ({ ...record, extensions }),
    )
    const { project, clear } = leftRoomSession({ ...first.project, roomRecords })

    clear()

    expect(project.roomRecords).toEqual(roomRecords)
    expect(project.paint).toBeUndefined()
  })
})

describe('clearing the last field of a room with a finish', () => {
  it.each(['room-floor', 'room-ceiling'] as const)(
    'keeps the record while the %s finish names it, then removes it with the finish',
    (kind) => {
      const { project, dispatcher, room, surface, finish, clear } = leftRoomSession()
      dispatcher.dispatch(setRoomPurpose(roomTarget(room()), 'kitchen'))
      finish(SAGE, kind)
      const [recordId = ''] = recordIds(project)

      dispatcher.dispatch(setRoomPurpose(roomTarget(room()), undefined))

      expect(recordIds(project)).toEqual([recordId])
      expect(resolveSurfacePaint(project, surface(kind))).toEqual(SAGE)

      clear(kind)

      expect(recordIds(project)).toEqual([])
    },
  )

  it('removes the record when only the neighbor and the story have a finish', () => {
    const { project, dispatcher, room } = leftRoomSession()
    const story = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const
    dispatcher.dispatch(assignSurfaceTreatment(story, SLATE))
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
    const neighborIds = recordIds(project)
    dispatcher.dispatch(setRoomPurpose(roomTarget(room()), 'kitchen'))

    dispatcher.dispatch(setRoomPurpose(roomTarget(room()), undefined))

    expect(recordIds(project)).toEqual(neighborIds)
  })
})

describe('clearing a finish that is already gone', () => {
  it('changes nothing while the other finish of the room remains', () => {
    const { project, dispatcher, surface, finish } = leftRoomSession()
    finish(SAGE)
    finish(OAK, 'room-ceiling')
    const clearFloor = clearSurfacePaint(surface())
    dispatcher.dispatch(clearFloor)
    const before = structuredClone(project)

    expect(dispatcher.dispatch(clearFloor).status).toBe('unchanged')
    expect(project).toEqual(before)
  })

  it('leaves an empty record where it is', () => {
    const first = leftRoomSession()
    first.finish(SAGE)
    const { project, clear } = leftRoomSession({ ...first.project, paint: undefined })
    const before = structuredClone(project)

    expect(clear().status).toBe('unchanged')
    expect(project).toEqual(before)
    expect(recordIds(project)).toHaveLength(1)
  })
})

describe('going back to the story finish in a room merged from two finished rooms', () => {
  it('shows the story finish, not that of the other former room', () => {
    const { project, dispatcher, room, surface, finish, clear } = leftRoomSession()
    const story = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const
    finish(SAGE)
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
    dispatcher.dispatch(assignSurfaceTreatment(story, SLATE))
    const [leftId = '', rightId = ''] = recordIds(project)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))
    expect(resolveSurfacePaint(project, surface())).toEqual(SAGE)

    clear()

    expect(resolveSurfacePaint(project, surface())).toEqual(SLATE)
    expect(room().recordId).toBe(leftId)
    expect(recordIds(project)).toEqual([leftId, rightId])
    expect(project.paint?.[roomSurfaceKey('room-floor', rightId)]).toEqual(OAK)
  })
})

describe('a finish command that names a stored room under a record id that is not stored', () => {
  it('changes nothing', () => {
    const { project, dispatcher, room, finish } = leftRoomSession()
    finish(SAGE)
    const stale = roomSurfaceRef('room-floor', { ...room(), recordId: 'not-stored' })
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(assignSurfaceTreatment(stale, OAK))

    expect(outcome.status).toBe('unchanged')
    expect(project).toEqual(before)
  })
})
