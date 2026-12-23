/* eslint-disable @typescript-eslint/naming-convention -- the keys are surface kinds, which are data. */
import { describe, expect, it } from 'vitest'
import { isRoofPaintKey, surfaceKey, surfaceKeyOwnerId, wholeSurfaceOf } from '../index'
import type { SurfaceRef } from '../index'
import type { RoofSurfaceRef } from './paint'

const DECK: SurfaceRef = { kind: 'roof-deck', roofId: 'r' }

/** One ref for each kind of surface a roof owns; a new roof surface kind must be added here. */
const REF_OF_EACH_ROOF_KIND: Record<RoofSurfaceRef['kind'], RoofSurfaceRef> = {
  'roof-plane': { kind: 'roof-plane', roofId: 'r', edgeId: 'south', tier: 1 },
  'roof-deck': DECK,
  'gable-wall': { kind: 'gable-wall', roofId: 'r', edgeId: 'east', side: 'outside' },
  'roof-trim': { kind: 'roof-trim', roofId: 'r' },
  'roof-gutter': { kind: 'roof-gutter', roofId: 'r' },
}

describe('surfaceKey for the deck of a roof', () => {
  it('is the kind and the roof id', () => {
    expect(surfaceKey(DECK)).toBe('roof-deck:r')
  })

  it('differs from the key of the whole roof and of any plane of it', () => {
    expect(surfaceKey(DECK)).not.toBe(surfaceKey({ kind: 'roof-plane', roofId: 'r' }))
    expect(surfaceKey(DECK)).not.toBe(surfaceKey({ kind: 'roof-plane', roofId: 'r', edgeId: 'e' }))
  })

  it('differs between two roofs', () => {
    expect(surfaceKey(DECK)).not.toBe(surfaceKey({ kind: 'roof-deck', roofId: 'other' }))
  })

  it('names the roof as the owner of the key', () => {
    expect(surfaceKeyOwnerId('roof-deck:r')).toBe('r')
  })
})

describe('isRoofPaintKey for the deck of a roof', () => {
  it('holds for the key of the deck of that roof, so removing the roof drops it', () => {
    expect(isRoofPaintKey('roof-deck:r', 'r')).toBe(true)
  })

  it('does not hold for the deck of another roof whose id starts the same', () => {
    expect(isRoofPaintKey('roof-deck:r10', 'r')).toBe(false)
    expect(isRoofPaintKey('roof-deck:r', 'r10')).toBe(false)
  })

  it.each(Object.entries(REF_OF_EACH_ROOF_KIND))(
    'holds for a roof surface of kind %s and only for its own roof',
    (_kind, ref) => {
      expect(isRoofPaintKey(surfaceKey(ref), 'r')).toBe(true)
      expect(isRoofPaintKey(surfaceKey(ref), 'other')).toBe(false)
    },
  )
})

describe('wholeSurfaceOf the deck of a roof', () => {
  it('is the whole roof, which the deck falls back to', () => {
    const result = wholeSurfaceOf(DECK)

    expect(result).toEqual({ kind: 'roof-plane', roofId: 'r' })
    expect(surfaceKey(result)).toBe('roof-plane:r')
  })
})
