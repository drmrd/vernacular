import { describe, expect, it } from 'vitest'
import { shownSurfaceKey, type PaintMap } from './room-finish'
import { colorFromHex } from '../color/color'
import { roomSurfaceRef, solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'

const A = solidTreatment(colorFromHex('#9aa583'), 'satin')
const B = solidTreatment(colorFromHex('#c8b89a'), 'matte')

const ROOM_FLOOR_KEY = 'room-floor:r1'
const ROOM_CEILING_KEY = 'room-ceiling:r1'
const OTHER_ROOM_KEY = 'room-floor:r2'
const FLOOR_KEY = 'floor:f1'
const CEILING_KEY = 'ceiling:f1'

const recordedRoom = { id: 'room:record:r1', floorId: 'f1', recordId: 'r1' }
const roomFloor = roomSurfaceRef('room-floor', recordedRoom)
const roomCeiling = roomSurfaceRef('room-ceiling', recordedRoom)
const unrecordedFloor = roomSurfaceRef('room-floor', { id: 'room:faces:x', floorId: 'f1' })

describe('the paint entry a room surface shows', () => {
  it('is the entry of the room when the room has one', () => {
    const paint: PaintMap = { [ROOM_FLOOR_KEY]: A, [FLOOR_KEY]: B }

    expect(shownSurfaceKey(paint, roomFloor)).toBe('room-floor:r1')
  })

  it('is the entry of the story floor when the room has none', () => {
    expect(shownSurfaceKey({ [FLOOR_KEY]: B }, roomFloor)).toBe('floor:f1')
  })

  it('is the entry of the story floor when nothing is painted', () => {
    expect(shownSurfaceKey(undefined, roomFloor)).toBe('floor:f1')
  })

  it('is the entry of the story ceiling for a room ceiling, not that of the story floor', () => {
    const paint: PaintMap = { [FLOOR_KEY]: B, [CEILING_KEY]: A }

    expect(shownSurfaceKey(paint, roomCeiling)).toBe('ceiling:f1')
  })

  it('is the entry of the room for a room ceiling that has one', () => {
    const paint: PaintMap = { [ROOM_CEILING_KEY]: A, [CEILING_KEY]: B }

    expect(shownSurfaceKey(paint, roomCeiling)).toBe('room-ceiling:r1')
  })

  it('is not taken from the floor finish of the same room for its ceiling', () => {
    const paint: PaintMap = { [ROOM_FLOOR_KEY]: A, [CEILING_KEY]: B }

    expect(shownSurfaceKey(paint, roomCeiling)).toBe('ceiling:f1')
  })

  it('is not taken from the finish of another room', () => {
    const paint: PaintMap = { [OTHER_ROOM_KEY]: A, [FLOOR_KEY]: B }

    expect(shownSurfaceKey(paint, roomFloor)).toBe('floor:f1')
  })

  it('is the story entry for a room without a record, whatever its own key holds', () => {
    const paint: PaintMap = { [surfaceKey(unrecordedFloor)]: A, [FLOOR_KEY]: B }

    expect(shownSurfaceKey(paint, unrecordedFloor)).toBe('floor:f1')
  })
})

describe('the paint entry any other surface shows', () => {
  const plainSurfaces: SurfaceRef[] = [
    { kind: 'wall-face', wallId: 'w1', side: 'left' },
    { kind: 'floor', floorId: 'f1' },
    { kind: 'ceiling', floorId: 'f1' },
    { kind: 'roof-plane', roofId: 'roof1', edgeId: 'e1' },
  ]

  it.each(plainSurfaces)('is its own for a $kind, painted or not', (ref) => {
    expect(shownSurfaceKey({ [surfaceKey(ref)]: A }, ref)).toBe(surfaceKey(ref))
    expect(shownSurfaceKey(undefined, ref)).toBe(surfaceKey(ref))
  })
})
