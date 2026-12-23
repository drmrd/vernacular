import { describe, expect, it } from 'vitest'
import { paintKeyOwnedBy, surfaceKey, surfaceKeyOwnerId, type SurfaceRef } from './paint'

const FACET_ID = 'bay:bay-1:facet:0'
const WALL_FACE_KINDS = new Set(['wall-face'])

function faceOf(wallId: string, side: 'left' | 'right', region?: string): SurfaceRef {
  return { kind: 'wall-face', wallId, side, ...(region === undefined ? {} : { region }) }
}

describe('the owner of the paint key of a wall face', () => {
  it('is the wall id, which for the facet of a bay holds the separator of the key', () => {
    expect(surfaceKeyOwnerId(surfaceKey(faceOf(FACET_ID, 'left')))).toBe(FACET_ID)
    expect(surfaceKeyOwnerId(surfaceKey(faceOf(FACET_ID, 'right')))).toBe(FACET_ID)
  })

  it('is the wall id also when the face is a region of the wall', () => {
    expect(surfaceKeyOwnerId(surfaceKey(faceOf(FACET_ID, 'left', 'band')))).toBe(FACET_ID)
  })

  it('stays the wall id of a drawn wall', () => {
    expect(surfaceKeyOwnerId(surfaceKey(faceOf('south', 'left')))).toBe('south')
  })

  it('lets a key be owned by its facet and by no other wall', () => {
    const key = surfaceKey(faceOf(FACET_ID, 'right'))

    expect(paintKeyOwnedBy(key, WALL_FACE_KINDS, FACET_ID)).toBe(true)
    expect(paintKeyOwnedBy(key, WALL_FACE_KINDS, 'bay')).toBe(false)
    expect(paintKeyOwnedBy(key, WALL_FACE_KINDS, 'bay:bay-1:facet:1')).toBe(false)
  })
})
