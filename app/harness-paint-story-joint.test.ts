import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  formatAssetReference,
  solidTreatment,
  surfaceKey,
  tiledImageTreatment,
  type AssetReference,
} from '../core'
import { HARNESS_TILED_IMAGE_TINT_HEX, resolveHarnessPaint } from './harness-paint'

const TEXTURE: AssetReference = { scope: 'pack:samples@1.0.0', contentHash: 'a'.repeat(64) }
const ENTRY = `exterior:${formatAssetReference(TEXTURE)}`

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
