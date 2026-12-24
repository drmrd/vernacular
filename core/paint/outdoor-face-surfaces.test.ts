import { describe, expect, it } from 'vitest'
import { exteriorRegionRef, outdoorFaceDrawList } from './outdoor-face-surfaces'

describe('exteriorRegionRef', () => {
  it.each(['left', 'right'] as const)(
    'names the outdoor faces of the %s side of a wall as a region of that side',
    (side) => {
      expect(exteriorRegionRef('w1', side)).toEqual({
        kind: 'wall-face',
        wallId: 'w1',
        side,
        region: 'exterior',
      })
    },
  )
})

describe('outdoorFaceDrawList', () => {
  it('lists the cladding of the wall, then of the story, then the whole side', () => {
    expect(outdoorFaceDrawList('w1', 'right', 'f1')).toEqual([
      { kind: 'wall-face', wallId: 'w1', side: 'right', region: 'exterior' },
      { kind: 'story-exterior', floorId: 'f1' },
      { kind: 'wall-face', wallId: 'w1', side: 'right' },
    ])
  })
})
