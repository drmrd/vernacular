import { describe, expect, it } from 'vitest'
import {
  isPorchPaintKey,
  isRoofPaintKey,
  patternFamilyFor,
  surfaceKey,
  surfaceKeyOwnerId,
} from '../index'
import type { SurfaceRef } from '../index'

const LINING: SurfaceRef = { kind: 'porch-gutter', porchId: 'p1' }

describe('surfaceKey for the gutter lining of a porch', () => {
  it('is the kind and the porch id', () => {
    expect(surfaceKey(LINING)).toBe('porch-gutter:p1')
  })

  it.each<SurfaceRef>([
    { kind: 'porch-roof', porchId: 'p1' },
    { kind: 'porch-roof-deck', porchId: 'p1' },
    { kind: 'porch-ceiling', porchId: 'p1' },
  ])('differs from the $kind key of the same porch', (other) => {
    expect(surfaceKey(LINING)).not.toBe(surfaceKey(other))
  })

  it('differs between two porches', () => {
    expect(surfaceKey(LINING)).not.toBe(surfaceKey({ kind: 'porch-gutter', porchId: 'other' }))
  })

  it('names the porch as the owner of the key', () => {
    expect(surfaceKeyOwnerId(surfaceKey(LINING))).toBe('p1')
  })
})

describe('isPorchPaintKey for the gutter lining of a porch', () => {
  it('holds for the key of the lining of that porch, so removing the porch drops it', () => {
    expect(isPorchPaintKey('porch-gutter:p1', 'p1')).toBe(true)
  })

  it('does not hold for the lining of another porch whose id starts the same', () => {
    expect(isPorchPaintKey('porch-gutter:p10', 'p1')).toBe(false)
    expect(isPorchPaintKey('porch-gutter:p1', 'p10')).toBe(false)
  })

  it('leaves the key to the porch when a roof with the same id is removed', () => {
    expect(isRoofPaintKey('porch-gutter:p1', 'p1')).toBe(false)
  })
})

describe('the gutter lining of a porch as a finish target', () => {
  it('has no pattern family', () => {
    expect(patternFamilyFor({ kind: 'porch-gutter', porchId: 'p1' })).toBeUndefined()
  })
})
