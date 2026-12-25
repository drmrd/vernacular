import { describe, expect, it } from 'vitest'

import {
  builtinSurfacePatterns,
  colorFromHex,
  formatAssetReference,
  getEntry,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  treatmentForPattern,
  type AssetReference,
  type SurfaceTreatment,
} from '../core'
import { HARNESS_TILED_IMAGE_TINT_HEX, resolveHarnessPaint } from './harness-paint'

const TEXTURE: AssetReference = { scope: 'pack:samples@1.0.0', contentHash: 'a'.repeat(64) }
const ENTRY = `exterior:${formatAssetReference(TEXTURE)}`

function inBuiltinPattern(patternId: string): SurfaceTreatment {
  const pattern = getEntry(builtinSurfacePatterns, patternId)
  if (pattern === undefined) throw new Error(`missing builtin pattern ${patternId}`)
  return treatmentForPattern(pattern)
}

describe('resolveHarnessPaint for the painted story joint scene', () => {
  it('puts the image on the front west upper wall and a color on the west one, both outside', () => {
    expect(resolveHarnessPaint(`story-joint-painted:${ENTRY}`)).toEqual({
      [surfaceKey({ kind: 'wall-face', wallId: 'upper-0', side: 'right' })]: tiledImageTreatment(
        TEXTURE,
        { tint: colorFromHex(HARNESS_TILED_IMAGE_TINT_HEX) },
      ),
      [surfaceKey({ kind: 'wall-face', wallId: 'upper-5', side: 'right' })]: solidTreatment(
        colorFromHex('#3f7f5f'),
        'matte',
      ),
    })
  })

  it('gives no paint without an image', () => {
    expect(resolveHarnessPaint('story-joint-painted:')).toBeUndefined()
  })
})

describe('resolveHarnessPaint for the story joint house in two claddings', () => {
  it('clads the ground story in slate and the upper one in wood shingles, and paints nothing else', () => {
    expect(resolveHarnessPaint('story-cladding')).toEqual({
      [surfaceKey({ kind: 'story-exterior', floorId: 'ground' })]: inBuiltinPattern('slate'),
      [surfaceKey({ kind: 'story-exterior', floorId: 'upper' })]: inBuiltinPattern('wood-shingles'),
    })
  })
})
