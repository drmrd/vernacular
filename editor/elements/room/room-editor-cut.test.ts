import { describe, expect, it } from 'vitest'
import { polygonCentroid, roomLabelAnchor } from '../../../core'
import {
  centerStackRooms,
  dividedRooms,
  NARROW_ROOM_CENTER,
  uncutRooms,
  WIDE_ROOM_CENTER,
} from '../../plan/room-label-cut-test-support'
import { roomEditor } from './room-editor'

describe('roomEditor anchor for a room that a stack cuts', () => {
  it.each(centerStackRooms())(
    'is the label anchor, off the stack at the centroid ($name)',
    ({ room }) => {
      const anchor = roomEditor.anchor?.(room)

      expect(anchor).toEqual(roomLabelAnchor(room))
      expect(anchor).not.toEqual(WIDE_ROOM_CENTER)
    },
  )

  it.each(dividedRooms())('is the label anchor of a room divided in two ($name)', ({ room }) => {
    const anchor = roomEditor.anchor?.(room)

    expect(anchor).toEqual(roomLabelAnchor(room))
    expect(anchor).not.toEqual(NARROW_ROOM_CENTER)
  })
})

describe('roomEditor anchor for a room that no stack cuts', () => {
  it.each(uncutRooms())('keeps the centroid of the room outline ($name)', ({ room }) => {
    expect(roomEditor.anchor?.(room)).toEqual(polygonCentroid(room.polygon))
    expect(roomEditor.anchor?.(room)).toEqual(WIDE_ROOM_CENTER)
  })
})
