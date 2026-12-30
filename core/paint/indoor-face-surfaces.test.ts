import { describe, expect, it } from 'vitest'
import { colorFromHex } from '../color/color'
import { solidTreatment, surfaceKey, type SurfaceRef } from '../model/paint'
import type { IndoorFace } from '../scene/indoor-faces'
import { indoorFaceStartSurface } from './indoor-face-surfaces'
import type { PaintMap } from './room-finish'

const OWN = solidTreatment(colorFromHex('#8a3b2e'), 'satin')

const room = { id: 'room:parlor', floorId: 'ground' }
const recorded = { ...room, recordId: 'parlor' }
const face: IndoorFace = { wallId: 'south', side: 'left', fromMm: 0, toMm: 3000, room: recorded }

const WHOLE_SIDE: SurfaceRef = { kind: 'wall-face', wallId: 'south', side: 'left' }
const ROOM_WALLS: SurfaceRef = {
  kind: 'room-walls',
  floorId: 'ground',
  roomId: 'room:parlor',
  roomRecordId: 'parlor',
}

const paintOn = (surface: SurfaceRef): PaintMap => ({ [surfaceKey(surface)]: OWN })

describe('the surface that a wall in a room starts on', () => {
  it('is the walls of the room, under its record', () => {
    expect(indoorFaceStartSurface(face, undefined)).toStrictEqual(ROOM_WALLS)
  })

  it('is the walls of a room that has no record yet', () => {
    const surface = indoorFaceStartSurface({ ...face, room }, {})

    expect(surface).toStrictEqual({ kind: 'room-walls', floorId: 'ground', roomId: 'room:parlor' })
  })

  it('is the whole side of the wall when that side has an entry', () => {
    expect(indoorFaceStartSurface(face, paintOn(WHOLE_SIDE))).toStrictEqual(WHOLE_SIDE)
  })

  it.each<[string, SurfaceRef]>([
    ['the walls of the room', ROOM_WALLS],
    ['the walls of the story', { kind: 'story-walls', floorId: 'ground' }],
    ['the other side of the wall', { kind: 'wall-face', wallId: 'south', side: 'right' }],
  ])('stays the walls of the room with an entry on %s', (_, painted) => {
    expect(indoorFaceStartSurface(face, paintOn(painted))).toStrictEqual(ROOM_WALLS)
  })
})
