import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { roomSurfaceKey, roomSurfaceRef, solidTreatment, type RoomSurfaceRef } from '../model/paint'
import type { Point, Project, RoomRecord } from '../model/types'
import { resolveSurfacePaint } from '../paint/resolve-surface-paint'
import type { RoomSceneNode } from '../scene/scene-graph'
import { removeElements } from './handlers/element-commands'
import { assignSurfaceTreatment, clearSurfacePaint } from './handlers/paint-commands'
import { roomTarget, setRoomName, setRoomPurpose } from './handlers/room-commands'
import {
  LEFT_POINT,
  leftRoomSession,
  partitionWallId,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from './testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID, UPPER_FLOOR_ID } from './testing/room-record-fixtures'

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

  it.each([
    { order: 'first', cleared: LEFT_POINT, other: RIGHT_POINT, finishOfOther: OAK },
    { order: 'second', cleared: RIGHT_POINT, other: LEFT_POINT, finishOfOther: SAGE },
  ])(
    'removes only the record of the $order finished room while the two stay apart',
    ({ cleared, other, finishOfOther }) => {
      const { project, dispatcher, finish } = leftRoomSession()
      finish(SAGE)
      dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
      const otherId = roomNodeAt(project, other).recordId ?? ''

      dispatcher.dispatch(clearSurfacePaint(roomSurfaceAt(project, cleared)))

      expect(recordIds(project)).toEqual([otherId])
      expect(project.paint).toEqual({ [roomSurfaceKey('room-floor', otherId)]: finishOfOther })
      expect(resolveSurfacePaint(project, roomSurfaceAt(project, other))).toEqual(finishOfOther)
    },
  )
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

interface MergedRooms {
  project: Project
  dispatcher: ReturnType<typeof dispatcherFor>
  room: () => RoomSceneNode
  surface: () => RoomSurfaceRef
  leftId: string
  rightId: string
}

/**
 * Two rooms with a floor finish each, the left one applied first, over a story finish, after the
 * wall between them is removed. `room` and `surface` give the merged room as it is now.
 */
function mergedFinishedRooms(floorId: string = GROUND_FLOOR_ID): MergedRooms {
  const project = twoRoomProject(floorId)
  const dispatcher = dispatcherFor(project)
  const room = (point: Point = LEFT_POINT) => roomNodeAt(project, point, floorId)
  const surface = (point?: Point) => roomSurfaceRef('room-floor', room(point))
  dispatcher.dispatch(assignSurfaceTreatment(surface(), SAGE))
  dispatcher.dispatch(assignSurfaceTreatment(surface(RIGHT_POINT), OAK))
  dispatcher.dispatch(assignSurfaceTreatment({ kind: 'floor', floorId }, SLATE))
  const [leftId = '', rightId = ''] = recordIds(project)
  dispatcher.dispatch(removeElements([{ kind: 'wall', id: partitionWallId(floorId) }]))
  return { project, dispatcher, room, surface, leftId, rightId }
}

const clearFinish = ({ dispatcher, surface }: MergedRooms) =>
  dispatcher.dispatch(clearSurfacePaint(surface()))
const setPurpose = ({ dispatcher, room }: MergedRooms) =>
  dispatcher.dispatch(setRoomPurpose(roomTarget(room()), 'kitchen'))
const clearPurpose = ({ dispatcher, room }: MergedRooms) =>
  dispatcher.dispatch(setRoomPurpose(roomTarget(room()), undefined))

describe('going back to the story finish in a room merged from two finished rooms', () => {
  it.each([GROUND_FLOOR_ID, UPPER_FLOOR_ID])(
    'shows the story finish, not that of the other former room, on story %s',
    (floorId) => {
      const merged = mergedFinishedRooms(floorId)
      const { project, room, surface, leftId, rightId } = merged
      expect(resolveSurfacePaint(project, surface())).toEqual(SAGE)

      clearFinish(merged)

      expect(resolveSurfacePaint(project, surface())).toEqual(SLATE)
      expect(room().recordId).toBe(leftId)
      expect(recordIds(project)).toEqual([leftId, rightId])
      expect(project.paint?.[roomSurfaceKey('room-floor', rightId)]).toEqual(OAK)
    },
  )

  it.each([
    { order: 'before', steps: [clearFinish, setPurpose, clearPurpose] },
    { order: 'after', steps: [setPurpose, clearPurpose, clearFinish] },
  ])(
    'still shows the story finish when the finish goes $order a purpose is set and cleared',
    ({ steps }) => {
      const merged = mergedFinishedRooms()
      const { project, room, surface, leftId, rightId } = merged

      steps.forEach((step) => step(merged))

      expect(resolveSurfacePaint(project, surface())).toEqual(SLATE)
      expect(room().recordId).toBe(leftId)
      expect(recordIds(project)).toEqual([leftId, rightId])
    },
  )
})
