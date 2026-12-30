import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  drawnIndoorFaces,
  exteriorRegionRef,
  indoorFaces,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
  type PaintMap,
  type SurfaceRef,
} from '../index'
import { roomAt } from './indoor-faces-test-support'
import {
  DEPTH_MM,
  HOUSE_WALLS,
  geometryWithRecord,
  roomRecord,
  wall,
} from './outdoor-faces-test-support'

const PARTITION = wall('partition', { x: 3000, y: 0 }, { x: 3000, y: DEPTH_MM })

/** The house as two rooms, of which only the west one has a record. */
const GEOMETRY = geometryWithRecord(
  [...HOUSE_WALLS, PARTITION],
  roomRecord(['south', 'partition', 'north', 'west']),
)

const WHOLE_SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'left' }
const ROOM_WALLS: SurfaceRef = {
  kind: 'room-walls',
  floorId: 'ground',
  roomId: 'any',
  roomRecordId: 'room-record',
}
const STORY_WALLS: SurfaceRef = { kind: 'story-walls', floorId: 'ground' }

const SIDE = 'wall-face:south:left'
const ROOM = 'room-walls:room-record'
const STORY = 'story-walls:ground'

function painted(...refs: readonly SurfaceRef[]): PaintMap {
  const treatment = solidTreatment(colorFromHex('#8a9a86'), 'eggshell')
  return Object.fromEntries(refs.map((ref) => [surfaceKey(ref), treatment]))
}

/** The keys drawn on the inner side of the south wall: in the west room, then in the east room. */
function drawnAlongSouth(paint: PaintMap | undefined): string[] {
  return drawnIndoorFaces(GEOMETRY, paint)
    .filter((face) => face.wallId === 'south')
    .map((face) => surfaceKey(face.surface))
}

describe('drawnIndoorFaces', () => {
  it('draws the whole side of each indoor face while nothing is painted', () => {
    const expected = indoorFaces(GEOMETRY).map((face) => ({
      ...face,
      surface: { kind: 'wall-face', wallId: face.wallId, side: face.side },
    }))

    expect(drawnIndoorFaces(GEOMETRY, undefined)).toEqual(expected)
  })

  it.each([
    ['the whole side', [WHOLE_SIDE], [SIDE, SIDE]],
    ['the walls of the west room', [ROOM_WALLS], [ROOM, SIDE]],
    ['the walls of the story', [STORY_WALLS], [STORY, STORY]],
    ['the side and the room walls', [ROOM_WALLS, WHOLE_SIDE], [SIDE, SIDE]],
    ['the side and the story walls', [STORY_WALLS, WHOLE_SIDE], [SIDE, SIDE]],
    ['the room walls and the story walls', [STORY_WALLS, ROOM_WALLS], [ROOM, STORY]],
    ['all three', [STORY_WALLS, ROOM_WALLS, WHOLE_SIDE], [SIDE, SIDE]],
  ])('draws the first finish a stretch has, with paint on %s', (_, refs, keys) => {
    expect(drawnAlongSouth(painted(...refs))).toEqual(keys)
  })

  it('names the room walls by the room of the stretch', () => {
    const west = roomAt(GEOMETRY, { x: 1500, y: 2000 })

    const drawn = drawnIndoorFaces(GEOMETRY, painted(ROOM_WALLS))

    expect(
      drawn.find((face) => face.wallId === 'partition' && face.side === 'left')?.surface,
    ).toEqual(roomSurfaceRef('room-walls', { ...west, floorId: 'ground' }))
  })

  it('draws no room walls for a room with no record, even from an entry under its scene id', () => {
    const east = roomAt(GEOMETRY, { x: 4500, y: 2000 })
    const bySceneId = roomSurfaceRef('room-walls', { id: east.id, floorId: 'ground' })

    expect(drawnAlongSouth(painted(bySceneId))).toEqual([SIDE, SIDE])
    expect(drawnAlongSouth(painted(bySceneId, STORY_WALLS))).toEqual([STORY, STORY])
  })

  it.each([
    ['the exterior region of the wall side', exteriorRegionRef('south', 'left')],
    ['the cladding of the story', { kind: 'story-exterior', floorId: 'ground' } as const],
  ])('draws nothing from %s', (_, outdoorOnly) => {
    expect(drawnAlongSouth(painted(outdoorOnly))).toEqual([SIDE, SIDE])
    expect(drawnAlongSouth(painted(outdoorOnly, STORY_WALLS))).toEqual([STORY, STORY])
  })
})
