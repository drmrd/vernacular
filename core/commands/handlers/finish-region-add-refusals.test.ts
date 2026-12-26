import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../../color/color'
import { addFinishRegion, type NewFinishRegion } from '../../index'
import { solidTreatment } from '../../model/paint'
import { wainscotParts } from '../testing/finish-region-fixture'
import { LEFT_POINT, roomNodeAt, twoRoomProject } from '../testing/room-finish-fixtures'
import { dispatcherFor, GROUND_FLOOR_ID } from '../testing/room-record-fixtures'

const SAGE = solidTreatment(colorFromHex('#9aa583'), 'satin')
const CREAM = solidTreatment(colorFromHex('#f3ead3'), 'matte')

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
