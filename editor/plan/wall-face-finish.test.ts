import { describe, expect, it } from 'vitest'
import {
  colorFromHex,
  exteriorRegionRef,
  patternTreatment,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
} from '../../core'
import type { AssetReference, SurfaceTreatment } from '../../core'
import { wallFaceFinish, type StoryWallFaces as StoryOutdoorFaces } from './wall-face-finish'

const solid = (hex: string): SurfaceTreatment => solidTreatment(colorFromHex(hex), 'matte')
const OWN_CLADDING = solid('#8a4b32')
const STORY_CLADDING = solid('#d9cdb4')
const WHOLE_SIDE = solid('#9aa583')

const OWN_KEY = surfaceKey(exteriorRegionRef('south', 'right'))
const STORY_KEY = surfaceKey({ kind: 'story-exterior', floorId: 'ground' })
const UPPER_STORY_KEY = surfaceKey({ kind: 'story-exterior', floorId: 'upper' })
const RIGHT_KEY = surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'right' })
const LEFT_KEY = surfaceKey({ kind: 'wall-face', wallId: 'south', side: 'left' })

/** The right side of the wall is outdoors from 1000 to 3000 mm along it. */
const OUTDOOR: StoryOutdoorFaces = {
  floorId: 'ground',
  faces: [{ wallId: 'south', side: 'right', fromMm: 1000, toMm: 3000 }],
}
const IN_THE_FACE_MM = 2000
const PAST_THE_FACE_MM = 3500

const EVERY_ENTRY = {
  [OWN_KEY]: OWN_CLADDING,
  [STORY_KEY]: STORY_CLADDING,
  [RIGHT_KEY]: WHOLE_SIDE,
}

describe('wallFaceFinish in an outdoor face', () => {
  const finishOf = (paint: Record<string, SurfaceTreatment> | undefined) =>
    wallFaceFinish(paint, OUTDOOR)('south', 'right', IN_THE_FACE_MM)

  it('takes the cladding of the wall, then of its story, then the whole side', () => {
    expect(finishOf(EVERY_ENTRY)).toBe(OWN_CLADDING)
    expect(finishOf({ [STORY_KEY]: STORY_CLADDING, [RIGHT_KEY]: WHOLE_SIDE })).toBe(STORY_CLADDING)
    expect(finishOf({ [RIGHT_KEY]: WHOLE_SIDE })).toBe(WHOLE_SIDE)
  })

  it('takes no cladding from the story of another floor', () => {
    const paint = { [UPPER_STORY_KEY]: STORY_CLADDING, [RIGHT_KEY]: WHOLE_SIDE }

    expect(finishOf(paint)).toBe(WHOLE_SIDE)
  })

  it.each([
    ['only other surfaces are painted', { [LEFT_KEY]: WHOLE_SIDE, [UPPER_STORY_KEY]: WHOLE_SIDE }],
    ['nothing is painted', undefined],
  ])('is bare when %s', (_, paint) => {
    expect(finishOf(paint)).toBeUndefined()
  })

  it.each([
    [
      'an image',
      tiledImageTreatment({ scope: 'pack:starter@1.0.0', contentHash: 'hash' } as AssetReference, {
        tint: colorFromHex('#9aa583'),
      }),
    ],
    ['a pattern', patternTreatment('running-bond', 200, [colorFromHex('#b4593d')])],
  ])('gives %s as it is stored', (_, treatment) => {
    expect(finishOf({ [STORY_KEY]: treatment })).toBe(treatment)
  })
})

describe('wallFaceFinish away from an outdoor face', () => {
  it('takes the whole side past the end of the face, even with claddings', () => {
    const finish = wallFaceFinish(EVERY_ENTRY, OUTDOOR)

    expect(finish('south', 'right', PAST_THE_FACE_MM)).toBe(WHOLE_SIDE)
  })

  it('takes the whole side on the other side of the wall', () => {
    const paint = { ...EVERY_ENTRY, [LEFT_KEY]: WHOLE_SIDE }

    expect(wallFaceFinish(paint, OUTDOOR)('south', 'left', IN_THE_FACE_MM)).toBe(WHOLE_SIDE)
  })

  it('takes the whole side when no distance is given', () => {
    expect(wallFaceFinish(EVERY_ENTRY, OUTDOOR)('south', 'right')).toBe(WHOLE_SIDE)
  })

  it.each([
    ['no story faces', null],
    ['an empty list of faces', { floorId: 'ground', faces: [] }],
  ])('takes the whole side with %s', (_, outdoor) => {
    const finish = wallFaceFinish(EVERY_ENTRY, outdoor)

    expect(finish('south', 'right', IN_THE_FACE_MM)).toBe(WHOLE_SIDE)
  })
})
