import { describe, expect, it } from 'vitest'
import { exteriorRegionRef, type OutdoorFace, type SurfaceRef } from '../../core'
import { wallFaceSurfaceAt } from './wall-face-surface-at'

/** The left side of the wall is outdoors from 1000 to 3000 mm along it. */
const LEFT_FACE: OutdoorFace = { wallId: 'south', side: 'left', fromMm: 1000, toMm: 3000 }
const RIGHT_FACE: OutdoorFace = { ...LEFT_FACE, side: 'right' }
const IN_THE_FACE_MM = 2000

const wholeSide = (wallId: string, side: 'left' | 'right'): SurfaceRef => ({
  kind: 'wall-face',
  wallId,
  side,
})

describe('wallFaceSurfaceAt', () => {
  it('names the exterior region of the side for a hit on its outdoor face', () => {
    const hit = { wallId: 'south', side: 'left', alongMm: IN_THE_FACE_MM } as const

    expect(wallFaceSurfaceAt(hit, [LEFT_FACE])).toEqual(exteriorRegionRef('south', 'left'))
  })

  it.each([500, 3500])('names the whole side at %s mm, clear of the outdoor face', (alongMm) => {
    const hit = { wallId: 'south', side: 'left', alongMm } as const

    expect(wallFaceSurfaceAt(hit, [LEFT_FACE])).toEqual(wholeSide('south', 'left'))
  })

  it.each([
    { what: 'the other side of the wall', wallId: 'south', side: 'right' },
    { what: 'another wall', wallId: 'north', side: 'left' },
  ] as const)('names the whole side on $what', ({ wallId, side }) => {
    const hit = { wallId, side, alongMm: IN_THE_FACE_MM }

    expect(wallFaceSurfaceAt(hit, [LEFT_FACE])).toEqual(wholeSide(wallId, side))
  })

  it.each(['left', 'right'] as const)(
    'names the region of the %s side of a garden wall',
    (side) => {
      const hit = { wallId: 'south', side, alongMm: IN_THE_FACE_MM }

      const surface = wallFaceSurfaceAt(hit, [LEFT_FACE, RIGHT_FACE])

      expect(surface).toEqual(exteriorRegionRef('south', side))
    },
  )

  it('names the whole side on a story with no outdoor face', () => {
    const hit = { wallId: 'south', side: 'left', alongMm: IN_THE_FACE_MM } as const

    expect(wallFaceSurfaceAt(hit, [])).toEqual(wholeSide('south', 'left'))
  })
})
