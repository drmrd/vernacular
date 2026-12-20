import { describe, expect, it } from 'vitest'
import {
  DEFAULT_METRIC_PREFERENCES,
  formatArea,
  polygonArea,
  polygonCentroid,
  roomLabelAnchor,
} from '../../core'
import { regionsArea } from '../../core/geometry/region-difference'
import { centerOf, layoutRoomLabels } from './label-layout'
import { roomLabelContent } from './room-label'
import { NARROW_ROOM_CENTER, WIDE_ROOM_CENTER } from '../../core/scene/room-cut-test-support'
import { centerStackRooms, dividedRooms, uncutRooms } from './room-label-cut-test-support'
import { worldToScreen, type Viewport } from './viewport'

const OPTIONS = { preferences: DEFAULT_METRIC_PREFERENCES }
const VIEWPORT: Viewport = { scale: 0.1 }
const CENTER_DIGITS = 5

describe('the label of a room that a stack cuts at its centroid', () => {
  it.each(centerStackRooms())(
    'is anchored at the label anchor, off the stack ($name)',
    ({ room }) => {
      const { anchor } = roomLabelContent(room, OPTIONS)

      expect(anchor).toEqual(roomLabelAnchor(room))
      expect(anchor).not.toEqual(WIDE_ROOM_CENTER)
    },
  )

  it.each(centerStackRooms())('shows the area of the floor that is left ($name)', ({ room }) => {
    const { area } = roomLabelContent(room, OPTIONS)

    expect(area).toBe(formatArea(regionsArea(room.cut!.clear), OPTIONS.preferences))
    expect(area).not.toBe(formatArea(polygonArea(room.clearPolygon), OPTIONS.preferences))
  })

  it.each(centerStackRooms())(
    'is laid out centered on the screen point of the label anchor ($name)',
    ({ room }) => {
      const [entry] = layoutRoomLabels([room], VIEWPORT, OPTIONS)
      const expected = worldToScreen(roomLabelAnchor(room), VIEWPORT)

      expect(entry!.kind).not.toBe('hidden')
      expect(centerOf(entry!.box).x).toBeCloseTo(expected.x, CENTER_DIGITS)
      expect(centerOf(entry!.box).y).toBeCloseTo(expected.y, CENTER_DIGITS)
    },
  )
})

describe('the label of a room that a stack divides in two', () => {
  it.each(dividedRooms())('is anchored at the label anchor, off the stack ($name)', ({ room }) => {
    const { anchor } = roomLabelContent(room, OPTIONS)

    expect(room.cut!.clear).toHaveLength(2)
    expect(anchor).toEqual(roomLabelAnchor(room))
    expect(anchor).not.toEqual(NARROW_ROOM_CENTER)
  })

  it.each(dividedRooms())('is laid out centered on that anchor ($name)', ({ room }) => {
    const [entry] = layoutRoomLabels([room], VIEWPORT, OPTIONS)
    const expected = worldToScreen(roomLabelAnchor(room), VIEWPORT)

    expect(centerOf(entry!.box).x).toBeCloseTo(expected.x, CENTER_DIGITS)
    expect(centerOf(entry!.box).y).toBeCloseTo(expected.y, CENTER_DIGITS)
  })
})

describe('the label of a room that no stack cuts', () => {
  it.each(uncutRooms())('keeps the centroid of the room outline ($name)', ({ room }) => {
    const { anchor } = roomLabelContent(room, OPTIONS)
    const [entry] = layoutRoomLabels([room], VIEWPORT, OPTIONS)
    const expected = worldToScreen(polygonCentroid(room.polygon), VIEWPORT)

    expect(anchor).toEqual(WIDE_ROOM_CENTER)
    expect(centerOf(entry!.box).x).toBeCloseTo(expected.x, CENTER_DIGITS)
    expect(centerOf(entry!.box).y).toBeCloseTo(expected.y, CENTER_DIGITS)
  })
})
