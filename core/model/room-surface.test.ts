import { describe, expect, it } from 'vitest'
import {
  isRoomSurface,
  roomSurfaceKey,
  roomSurfaceRef,
  storySurfaceOf,
  surfaceKey,
  surfaceKeyOwnerId,
  type SurfaceRef,
} from './paint'
import { wholeSurfaceOf } from '../paint/whole-surface'

const recordedRoom = { id: 'room:record:r1', floorId: 'f1', recordId: 'r1' }
const unrecordedRoom = { id: 'room:faces:x', floorId: 'f1' }
const otherUnrecordedRoom = { id: 'room:faces:y', floorId: 'f1' }

describe('a reference to a room surface', () => {
  it('names the story, the room, and the room record', () => {
    expect(roomSurfaceRef('room-floor', recordedRoom)).toStrictEqual({
      kind: 'room-floor',
      floorId: 'f1',
      roomId: 'room:record:r1',
      roomRecordId: 'r1',
    })
  })

  it('has no record id for a room without a record', () => {
    expect(roomSurfaceRef('room-floor', unrecordedRoom)).not.toHaveProperty('roomRecordId')
  })
})

describe('the key of a room surface', () => {
  it('is the surface kind and the room record id', () => {
    expect(surfaceKey(roomSurfaceRef('room-floor', recordedRoom))).toBe('room-floor:r1')
    expect(surfaceKey(roomSurfaceRef('room-ceiling', recordedRoom))).toBe('room-ceiling:r1')
    expect(surfaceKey(roomSurfaceRef('room-walls', recordedRoom))).toBe('room-walls:r1')
  })

  it('falls back to the room id for a room without a record', () => {
    expect(surfaceKey(roomSurfaceRef('room-floor', unrecordedRoom))).toBe('room-floor:room:faces:x')
    expect(surfaceKey(roomSurfaceRef('room-walls', unrecordedRoom))).toBe('room-walls:room:faces:x')
  })

  it('differs between two rooms without records', () => {
    expect(surfaceKey(roomSurfaceRef('room-floor', unrecordedRoom))).not.toBe(
      surfaceKey(roomSurfaceRef('room-floor', otherUnrecordedRoom)),
    )
  })

  it('differs between the floor and the ceiling of one room without a record', () => {
    expect(surfaceKey(roomSurfaceRef('room-floor', unrecordedRoom))).not.toBe(
      surfaceKey(roomSurfaceRef('room-ceiling', unrecordedRoom)),
    )
  })

  it('keeps a record id that holds separators whole', () => {
    expect(roomSurfaceKey('room-floor', 'a|b:c')).toBe('room-floor:a|b:c')
  })

  it.each(['room-floor', 'room-ceiling', 'room-walls'] as const)(
    'is the same for a %s built from a reference or from the record id',
    (kind) => {
      const room = { id: 'room:record:a|b:c', floorId: 'f1', recordId: 'a|b:c' }
      const key = surfaceKey(roomSurfaceRef(kind, room))

      expect(key).toBe(roomSurfaceKey(kind, 'a|b:c'))
      expect(surfaceKeyOwnerId(key)).toBe('a|b:c')
    },
  )

  it('reads the whole room id as the owner when the room has no record', () => {
    expect(surfaceKeyOwnerId('room-floor:room:faces:w1:left|w2:right:x')).toBe(
      'room:faces:w1:left|w2:right:x',
    )
  })

  it.each(['room-floor:a|b:c', 'room-ceiling:a|b:c', 'room-walls:a|b:c'])(
    'reads the whole record id as the owner of %s',
    (key) => {
      expect(surfaceKeyOwnerId(key)).toBe('a|b:c')
    },
  )
})

describe('the key of the walls of a story', () => {
  it('is the surface kind and the floor id, which is also the owner', () => {
    const key = surfaceKey({ kind: 'story-walls', floorId: 'g' })

    expect(key).toBe('story-walls:g')
    expect(surfaceKeyOwnerId(key)).toBe('g')
  })
})

describe('telling room surfaces from other surfaces', () => {
  it.each(['room-floor', 'room-ceiling', 'room-walls'] as const)(
    'counts a %s as a room surface',
    (kind) => {
      expect(isRoomSurface(roomSurfaceRef(kind, recordedRoom))).toBe(true)
    },
  )

  const otherSurfaces: SurfaceRef[] = [
    { kind: 'wall-face', wallId: 'w1', side: 'left' },
    { kind: 'floor', floorId: 'f1' },
    { kind: 'ceiling', floorId: 'f1' },
    { kind: 'story-walls', floorId: 'f1' },
    { kind: 'roof-plane', roofId: 'roof1' },
    { kind: 'chimney', chimneyId: 'c1' },
    { kind: 'porch-floor', porchId: 'p1' },
    { kind: 'porch-ceiling', porchId: 'p1' },
  ]

  it.each(otherSurfaces)('does not count a $kind as a room surface', (ref) => {
    expect(isRoomSurface(ref)).toBe(false)
  })
})

describe('the story surface a room surface falls back to', () => {
  it('is the story floor for a room floor', () => {
    expect(storySurfaceOf(roomSurfaceRef('room-floor', recordedRoom))).toStrictEqual({
      kind: 'floor',
      floorId: 'f1',
    })
  })

  it('is the story ceiling for a room ceiling', () => {
    expect(storySurfaceOf(roomSurfaceRef('room-ceiling', recordedRoom))).toStrictEqual({
      kind: 'ceiling',
      floorId: 'f1',
    })
  })

  it('is the walls of the story for the walls of a room', () => {
    expect(storySurfaceOf(roomSurfaceRef('room-walls', recordedRoom))).toStrictEqual({
      kind: 'story-walls',
      floorId: 'f1',
    })
  })
})

describe('the whole surface of a room surface', () => {
  it('is the room surface itself', () => {
    const ref = roomSurfaceRef('room-floor', recordedRoom)

    expect(wholeSurfaceOf(ref)).toStrictEqual(ref)
  })
})
