import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { patternTreatment, roomSurfaceKey, solidTreatment } from '../model/paint'
import type { Project } from '../model/types'
import { resolveSurfacePaint } from '../paint/resolve-surface-paint'
import { removeElements } from './handlers/element-commands'
import { assignSurfaceTreatment } from './handlers/paint-commands'
import { roomTarget, setRoomName } from './handlers/room-commands'
import { roomScope, storedRegion } from './testing/finish-region-fixture'
import {
  LEFT_POINT,
  leftRoomSession,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
} from './testing/room-finish-fixtures'
import { drawPartition } from './testing/room-record-fixtures'

const PAPER = patternTreatment('striped-wallpaper', 100, [
  colorFromHex('#e8e0cc'),
  colorFromHex('#9aa583'),
])
const BOARDS = patternTreatment('beadboard', 80, [colorFromHex('#f4f1e8'), colorFromHex('#c8c2b4')])
const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')

function recordIds(project: Project): string[] {
  return (project.roomRecords ?? []).map(({ id }) => id)
}

describe('the first finish on the walls of one room', () => {
  it('makes the record of the room and one entry for its walls', () => {
    const { project, room, finish } = leftRoomSession()

    finish(PAPER, 'room-walls')

    const recordId = room().recordId ?? ''
    expect(recordIds(project)).toEqual([recordId])
    expect(project.paint).toEqual({ [roomSurfaceKey('room-walls', recordId)]: PAPER })
  })

  it('shows on the walls of that room and not on those of its neighbor', () => {
    const { project, surface, finish } = leftRoomSession()

    finish(PAPER, 'room-walls')

    const neighbor = roomSurfaceAt(project, RIGHT_POINT, 'room-walls')
    expect(resolveSurfacePaint(project, surface('room-walls'))).toEqual(PAPER)
    expect(resolveSurfacePaint(project, neighbor)).toBeUndefined()
    expect(roomNodeAt(project, RIGHT_POINT).recordId).toBeUndefined()
  })

  it('takes the finish and the record back in one undo step', () => {
    const { project, dispatcher, finish } = leftRoomSession()
    finish(PAPER, 'room-walls')
    expect(recordIds(project)).toHaveLength(1)

    dispatcher.undo()

    expect(project.paint).toBeUndefined()
    expect(project.roomRecords).toBeUndefined()
    expect(dispatcher.canUndo()).toBe(false)
  })
})

describe('a room record with a finish on its walls', () => {
  it('stays when the name of the room is cleared', () => {
    const { project, dispatcher, room, finish } = leftRoomSession()
    dispatcher.dispatch(setRoomName(roomTarget(room()), 'Parlor'))
    const [recordId = ''] = recordIds(project)
    finish(PAPER, 'room-walls')

    dispatcher.dispatch(setRoomName(roomTarget(room()), ''))

    expect(recordIds(project)).toEqual([recordId])
    expect(project.roomRecords?.[0]).not.toHaveProperty('name')
    expect(project.paint).toEqual({ [roomSurfaceKey('room-walls', recordId)]: PAPER })
  })

  it('goes with that finish when it holds nothing else', () => {
    const { project, room, finish, clear } = leftRoomSession()
    const formerId = room().id
    finish(PAPER, 'room-walls')
    expect(recordIds(project)).toHaveLength(1)

    clear('room-walls')

    expect(recordIds(project)).toEqual([])
    expect(project.paint).toBeUndefined()
    expect(room().id).toBe(formerId)
  })

  it('stays when that finish goes and the floor keeps its own', () => {
    const { project, finish, clear } = leftRoomSession()
    finish(SAGE)
    finish(PAPER, 'room-walls')
    const [recordId = ''] = recordIds(project)
    const floorEntry = { [roomSurfaceKey('room-floor', recordId)]: SAGE }
    const wallsEntry = { [roomSurfaceKey('room-walls', recordId)]: PAPER }
    expect(project.paint).toEqual({ ...floorEntry, ...wallsEntry })

    clear('room-walls')

    expect(recordIds(project)).toEqual([recordId])
    expect(project.paint).toEqual(floorEntry)
  })

  it('stays when that finish goes and a finish region names the record', () => {
    const first = leftRoomSession()
    first.finish(PAPER, 'room-walls')
    const [recordId = ''] = recordIds(first.project)
    const finishRegions = [storedRegion('dado', roomScope(recordId))]
    const { project, clear } = leftRoomSession({ ...first.project, finishRegions })

    clear('room-walls')

    expect(recordIds(project)).toEqual([recordId])
    expect(project.paint).toBeUndefined()
  })
})

describe('a partition that is removed and drawn again', () => {
  it('gives each room the finish of its walls back', () => {
    const { project, dispatcher, finish } = leftRoomSession()
    const wallsAt = (point: typeof LEFT_POINT) => roomSurfaceAt(project, point, 'room-walls')
    finish(PAPER, 'room-walls')
    dispatcher.dispatch(assignSurfaceTreatment(wallsAt(RIGHT_POINT), BOARDS))

    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))
    dispatcher.dispatch(drawPartition())

    expect(resolveSurfacePaint(project, wallsAt(LEFT_POINT))).toEqual(PAPER)
    expect(resolveSurfacePaint(project, wallsAt(RIGHT_POINT))).toEqual(BOARDS)
  })
})
