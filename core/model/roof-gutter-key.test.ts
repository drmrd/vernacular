import { describe, expect, it } from 'vitest'
import {
  isRoofPaintKey,
  patternFamilyFor,
  surfaceKey,
  surfaceKeyOwnerId,
  wholeSurfaceOf,
} from '../index'
import type { SurfaceRef } from '../index'

const LINING: SurfaceRef = { kind: 'roof-gutter', roofId: 'r' }

describe('surfaceKey for the gutter lining of a roof', () => {
  it('is the kind and the roof id', () => {
    expect(surfaceKey(LINING)).toBe('roof-gutter:r')
  })

  it.each<SurfaceRef>([
    { kind: 'roof-plane', roofId: 'r' },
    { kind: 'roof-deck', roofId: 'r' },
    { kind: 'roof-trim', roofId: 'r' },
  ])('differs from the $kind key of the same roof', (other) => {
    expect(surfaceKey(LINING)).not.toBe(surfaceKey(other))
  })

  it('differs between two roofs', () => {
    expect(surfaceKey(LINING)).not.toBe(surfaceKey({ kind: 'roof-gutter', roofId: 'other' }))
  })

  it('names the roof as the owner of the key', () => {
    expect(surfaceKeyOwnerId('roof-gutter:r')).toBe('r')
  })
})

describe('isRoofPaintKey for the gutter lining of a roof', () => {
  it('holds for the key of the lining of that roof, so removing the roof drops it', () => {
    expect(isRoofPaintKey('roof-gutter:r', 'r')).toBe(true)
  })

  it('does not hold for the lining of another roof whose id starts the same', () => {
    expect(isRoofPaintKey('roof-gutter:r10', 'r')).toBe(false)
    expect(isRoofPaintKey('roof-gutter:r', 'r10')).toBe(false)
  })
})

describe('the gutter lining of a roof as a finish target', () => {
  it('belongs to the whole roof, which a first click selects', () => {
    const result = wholeSurfaceOf(LINING)

    expect(result).toEqual({ kind: 'roof-plane', roofId: 'r' })
    expect(surfaceKey(result)).toBe('roof-plane:r')
  })

  it('has no pattern family', () => {
    expect(patternFamilyFor(LINING.kind)).toBeUndefined()
  })
})
