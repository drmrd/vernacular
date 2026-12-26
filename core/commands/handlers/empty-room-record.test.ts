import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { addFinishRegion, removeFinishRegion, type NewFinishRegion } from '../../index'
import { roomSurfaceRef, solidTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import type { RoomSceneNode } from '../../scene/scene-graph'
import {
  exteriorScope,
  regionKey,
  roomScope,
  storedRegion,
  wainscotParts,
} from '../testing/finish-region-fixture'
import {
  LEFT_POINT,
  leftRoomSession,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID } from '../testing/room-record-fixtures'
import { removeElements } from './element-commands'
import { assignSurfaceTreatment } from './paint-commands'
import { roomTarget, setRoomName } from './room-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const OAK = solidTreatment(colorFromHex('#c8b89a'), 'matte')

function recordIds(project: Project): string[] {
  return (project.roomRecords ?? []).map(({ id }) => id)
}

function regionIds(project: Project): string[] {
  return (project.finishRegions ?? []).map(({ id }) => id)
}

function inLeftRoom(project: Project, id = 'wainscot'): NewFinishRegion {
  const room = roomNodeAt(project, LEFT_POINT)
  return { id, parts: wainscotParts(), target: { kind: 'room', room } }
}

/** A project whose left room has a record with a name, and a wainscot written beside it. */
function namedRoomWithRegion() {
  const first = leftRoomSession()
  first.dispatcher.dispatch(setRoomName(roomTarget(first.room()), 'Parlor'))
  const [recordId = ''] = recordIds(first.project)
  const finishRegions = [storedRegion('wainscot', roomScope(recordId))]
  return { recordId, ...leftRoomSession({ ...first.project, finishRegions }) }
}

describe('a room record that a finish region belongs to', () => {
  it('stays when the name, the only other thing it held, is cleared', () => {
    const { project, dispatcher, room, recordId } = namedRoomWithRegion()

    dispatcher.dispatch(setRoomName(roomTarget(room()), ''))

    expect(recordIds(project)).toEqual([recordId])
    expect(project.roomRecords?.[0]).not.toHaveProperty('name')
  })

  it('stays when the last finish of the room is cleared', () => {
    const { project, dispatcher, room, finish, clear, recordId } = namedRoomWithRegion()
    finish(SAGE)
    dispatcher.dispatch(setRoomName(roomTarget(room()), ''))

    clear()

    expect(recordIds(project)).toEqual([recordId])
    expect(project.paint).toBeUndefined()
  })

  it('goes when the only regions are those of another room and of the outside', () => {
    const first = leftRoomSession()
    first.finish(SAGE)
    const finishRegions = [
      storedRegion('hall-wainscot', roomScope('hall')),
      storedRegion('base', exteriorScope(GROUND_FLOOR_ID)),
    ]
    const { project, clear } = leftRoomSession({ ...first.project, finishRegions })

    clear()

    expect(recordIds(project)).toEqual([])
  })
})

describe('removeFinishRegion', () => {
  it('removes the region, its entry, and the record it alone held, in one undo step', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project), SAGE))
    const added = structuredClone(project)

    dispatcher.dispatch(removeFinishRegion('wainscot'))

    expect(regionIds(project)).toEqual([])
    expect(project.paint ?? {}).toEqual({})
    expect(recordIds(project)).toEqual([])
    dispatcher.undo()
    expect(project).toEqual(added)
  })

  it('removes one of two regions with its own entry only, and keeps the record', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project), SAGE))
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project, 'frieze'), OAK))

    dispatcher.dispatch(removeFinishRegion('wainscot'))

    expect(regionIds(project)).toEqual(['frieze'])
    expect(project.paint).toEqual({ [regionKey('frieze')]: OAK })
    expect(recordIds(project)).toHaveLength(1)
  })

  it.each([
    ['a name', (room: RoomSceneNode) => setRoomName(roomTarget(room), 'Parlor')],
    [
      'a floor finish',
      (room: RoomSceneNode) => assignSurfaceTreatment(roomSurfaceRef('room-floor', room), OAK),
    ],
  ])('keeps a record that holds %s as well', (_held, hold) => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project), SAGE))
    dispatcher.dispatch(hold(roomNodeAt(project, LEFT_POINT)))
    const records = structuredClone(project.roomRecords)

    dispatcher.dispatch(removeFinishRegion('wainscot'))

    expect(regionIds(project)).toEqual([])
    expect(project.roomRecords).toEqual(records)
  })

  it('keeps a record whose room would take the record of a room that merged into it', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    dispatcher.dispatch(addFinishRegion(inLeftRoom(project), SAGE))
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, RIGHT_POINT), OAK))
    const bothRecords = recordIds(project)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))

    dispatcher.dispatch(removeFinishRegion('wainscot'))

    expect(regionIds(project)).toEqual([])
    expect(recordIds(project)).toEqual(bothRecords)
    expect(roomNodeAt(project, LEFT_POINT).recordId).toBe(bothRecords[0])
  })

  it('removes a region of the outside of a story and leaves every room record', () => {
    const first = leftRoomSession()
    first.finish(SAGE)
    const { project, dispatcher } = first
    const records = structuredClone(project.roomRecords)
    const target = { kind: 'story-exterior', floorId: GROUND_FLOOR_ID } as const
    dispatcher.dispatch(addFinishRegion({ id: 'base', parts: wainscotParts(), target }, OAK))

    dispatcher.dispatch(removeFinishRegion('base'))

    expect(regionIds(project)).toEqual([])
    expect(Object.keys(project.paint ?? {})).not.toContain(regionKey('base'))
    expect(project.roomRecords).toEqual(records)
  })

  it('changes nothing for an id that no region has', () => {
    const { dispatcher } = namedRoomWithRegion()

    expect(dispatcher.dispatch(removeFinishRegion('frieze'))).toEqual({ status: 'unchanged' })
  })
})
