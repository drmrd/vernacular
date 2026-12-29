import { describe, expect, it } from 'vitest'
import { addFinishRegion, finishRegionRef, roomSurfaceRef } from '../../core'
import { wainscotParts } from '../../core/commands/testing/finish-region-fixture'
import {
  LEFT_POINT,
  PARTITION_WALL_ID,
  roomNodeAt,
} from '../../core/commands/testing/room-finish-fixtures'
import { clicksOn, hit } from './room-walls-click-test-support'

const ON_THE_PARTITION = { x: 1950, y: 1500 }

/** The two room house with a wainscot in its left room, and a click on the piece that it draws. */
function houseWithAWainscot() {
  const house = clicksOn()
  const room = roomNodeAt(house.session.getProject(), LEFT_POINT)
  const target = { kind: 'room' as const, room }
  house.session.dispatch(addFinishRegion({ id: 'dado', parts: wainscotParts(), target }))
  const area = finishRegionRef(house.session.getProject().finishRegions![0]!)
  const onTheArea = hit(PARTITION_WALL_ID, ON_THE_PARTITION, area)
  return { ...house, area, onTheArea }
}

describe('a click on the piece that an area draws', () => {
  it('selects the wall and targets the area at the first click', () => {
    const { click, onTheArea, area, selection } = houseWithAWainscot()

    expect(click(onTheArea)).toEqual(area)
    expect(selection.getSelectedIds()).toEqual(new Set([`wall:${PARTITION_WALL_ID}`]))
  })

  it('keeps the area at a second click on the same piece', () => {
    const { click, onTheArea, area } = houseWithAWainscot()
    click(onTheArea)

    expect(click(onTheArea)).toEqual(area)
  })

  it('gives way to the walls of the room at a click on the same wall above it', () => {
    const { click, onTheArea, session } = houseWithAWainscot()
    click(onTheArea)

    const above = click(hit(PARTITION_WALL_ID, ON_THE_PARTITION))

    const room = roomNodeAt(session.getProject(), LEFT_POINT)
    expect(above).toEqual(roomSurfaceRef('room-walls', room))
  })

  it('asks for the perceived color of the area', () => {
    const { click, onTheArea, area, perceivedColor } = houseWithAWainscot()

    click(onTheArea)

    expect(perceivedColor.getRequest()).toEqual({ surface: area, ndc: { x: 0, y: 0 } })
  })
})

describe('a click on the piece of a ceiling that an area draws', () => {
  it('selects the room and targets the area at the first click', () => {
    const { session, selection, click } = clicksOn()
    const room = roomNodeAt(session.getProject(), LEFT_POINT)
    const parts = [{ kind: 'ceiling-band' as const, run: { kind: 'all' as const }, depthMm: 450 }]
    const target = { kind: 'room' as const, room }
    session.dispatch(addFinishRegion({ id: 'cornice', parts, target }))
    const area = finishRegionRef(session.getProject().finishRegions![0]!)

    const clicked = click({ ...hit('', ON_THE_PARTITION, area), element: room.element! })

    expect(clicked).toEqual(area)
    expect(selection.getSelectedIds()).toEqual(new Set([room.id]))
  })
})
