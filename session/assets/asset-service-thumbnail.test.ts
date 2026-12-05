import { describe, expect, it } from 'vitest'
import type { AssetReference } from '../../core'
import { emptyAssetService } from './asset-service'

describe('the empty asset service', () => {
  it('the empty asset service has no thumbnail', async () => {
    const reference: AssetReference = { scope: 'pack:grass@1.0.0', contentHash: 'thumb123' }

    const bytes = await emptyAssetService().thumbnail(reference)

    expect(bytes).toBeUndefined()
  })
})
