import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { addFinishRegion, type NewFinishRegion } from '../../index'
import { patternTreatment, roomSurfaceRef, solidTreatment } from '../../model/paint'
import type { Project } from '../../model/types'
import { regionKey, wainscotParts } from '../testing/finish-region-fixture'
import { rejectionOfOutcome } from '../testing/outcome-of'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  RIGHT_POINT,
  roomNodeAt,
  roomSurfaceAt,
  twoRoomProject,
} from '../testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID, UPPER_FLOOR_ID } from '../testing/room-record-fixtures'
import { removeElements } from './element-commands'
import { assignSurfaceTreatment } from './paint-commands'
import { removeFloor } from './project-commands'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const CREAM = solidTreatment(colorFromHex('#f3ead3'), 'matte')

function planksAt(scale: number) {
  return patternTreatment('plank', scale, [colorFromHex('#c8b89a')])
}

function outside(id: string, floorId: string): NewFinishRegion {
  return { id, parts: wainscotParts(), target: { kind: 'story-exterior', floorId } }
}

describe('addFinishRegion refuses', () => {
  it('the outside of a story that does not exist', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(addFinishRegion(outside('base', 'no-such-floor'), SAGE))

    expect(outcome).toMatchObject({ status: 'rejected', rejection: { rule: 'floor/missing' } })
    expect(project).toEqual(before)
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('an id that a region of another scope has', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    // The first add gives the room its record, so each add reads the room as it is then.
    const inRoom = (id: string) => {
      const room = roomNodeAt(project, LEFT_POINT)
      return addFinishRegion({ id, parts: wainscotParts(), target: { kind: 'room', room } }, SAGE)
    }
    dispatcher.dispatch(inRoom('frieze'))
    dispatcher.dispatch(inRoom('wainscot'))
    expect(project.finishRegions?.map(({ id }) => id)).toEqual(['frieze', 'wainscot'])
    const before = structuredClone(project)

    expect(() =>
      dispatcher.dispatch(addFinishRegion(outside('wainscot', GROUND_FLOOR_ID), CREAM)),
    ).toThrow(
      expect.objectContaining({
        cause: expect.objectContaining({
          message: expect.stringContaining('Finish region id already in use: wainscot'),
        }),
      }),
    )
    expect(project).toEqual(before)
  })
})

/** An add for the room at the point, built from the room as it is now. */
function addToRoom(project: Project, floorId: string, point = LEFT_POINT) {
  const room = roomNodeAt(project, point, floorId)
  const target = { kind: 'room', room } as const
  return addFinishRegion({ id: 'wainscot', parts: wainscotParts(), target }, CREAM)
}

describe('addFinishRegion given a room that is gone since the add was built', () => {
  it('stores nothing when a merge of two rooms has set the record of the room aside', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    for (const point of [LEFT_POINT, RIGHT_POINT]) {
      dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceAt(project, point), SAGE))
    }
    const setAside = roomNodeAt(project, RIGHT_POINT).recordId
    const lateAdd = addToRoom(project, GROUND_FLOOR_ID, RIGHT_POINT)
    dispatcher.dispatch(removeElements([{ kind: 'wall', id: PARTITION_WALL_ID }]))
    expect(project.roomRecords?.map(({ id }) => id)).toContain(setAside)
    expect(roomNodeAt(project, RIGHT_POINT).recordId).not.toBe(setAside)
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(lateAdd)

    expect(project).toEqual(before)
    expect(outcome).toEqual({ status: 'unchanged' })
  })

  it('stores nothing when the story of the room has been removed', () => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    const upperRoom = roomNodeAt(project, LEFT_POINT, UPPER_FLOOR_ID)
    dispatcher.dispatch(assignSurfaceTreatment(roomSurfaceRef('room-floor', upperRoom), SAGE))
    const lateAdd = addToRoom(project, UPPER_FLOOR_ID)
    dispatcher.dispatch(removeFloor(UPPER_FLOOR_ID))
    const before = structuredClone(project)

    const outcome = dispatcher.dispatch(lateAdd)

    expect(project).toEqual(before)
    expect(outcome).toEqual({ status: 'unchanged' })
  })
})

describe('addFinishRegion given a pattern', () => {
  it.each([0, 100_001])('refuses a size of %s mm and stores nothing', (scale) => {
    const project = twoRoomProject()
    const dispatcher = dispatcherFor(project)
    const room = roomNodeAt(project, LEFT_POINT)
    const target = { kind: 'room', room } as const
    const add = addFinishRegion({ id: 'wainscot', parts: wainscotParts(), target }, planksAt(scale))

    const rejection = rejectionOfOutcome(dispatcher.dispatch(add))

    expect(rejection.rule).toBe('length/positive')
    expect(rejection.detail).toEqual({ label: 'Size', valueMm: scale })
    expect(project.finishRegions).toBeUndefined()
    expect(project.roomRecords).toBeUndefined()
    expect(project.paint).toBeUndefined()
    expect(dispatcher.canUndo()).toBe(false)
  })

  it('takes a size out of range that the project holds, so an area of an old file can be copied', () => {
    const held = { [regionKey('base')]: planksAt(0) }
    const project: Project = { ...twoRoomProject(), paint: held }

    dispatcherFor(project).dispatch(addFinishRegion(outside('copy', GROUND_FLOOR_ID), planksAt(0)))

    expect(project.paint).toEqual({ ...held, [regionKey('copy')]: planksAt(0) })
  })
})
