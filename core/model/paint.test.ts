import { describe, expect, it } from 'vitest'
import {
  patternTreatment,
  solidTreatment,
  surfaceKey,
  surfaceKeyOwnerId,
  surfaceTint,
  surfaceTintHex,
  tiledImageTreatment,
  withoutPaintKeys,
  type SurfaceRef,
} from './paint'
import { finishRegionRef } from '../index'
import type { AssetReference } from './asset-reference'
import { colorFromHex } from '../color/color'

const leftFace: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
const rightFace: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'right' }
const floor: SurfaceRef = { kind: 'floor', floorId: 'floor-1' }
const ceiling: SurfaceRef = { kind: 'ceiling', floorId: 'floor-1' }

describe('surfaceKey', () => {
  it('is stable for structurally equal refs', () => {
    expect(surfaceKey({ kind: 'floor', floorId: 'floor-1' })).toBe(surfaceKey(floor))
  })

  it('distinguishes the two faces of one wall', () => {
    expect(surfaceKey(leftFace)).not.toBe(surfaceKey(rightFace))
  })

  it('distinguishes a floor from a ceiling on the same floor', () => {
    expect(surfaceKey(floor)).not.toBe(surfaceKey(ceiling))
  })

  it('keys an unsubdivided wall face without a region segment', () => {
    expect(surfaceKey(leftFace)).toBe('wall-face:wall-1:left')
  })

  it('appends the region to the key of a subdivided wall face', () => {
    const fieldRegion: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'wall-1',
      side: 'left',
      region: 'field',
    }
    expect(surfaceKey(fieldRegion)).toBe('wall-face:wall-1:left:field')
  })

  it('distinguishes sub-areas of one wall face by region', () => {
    const wainscot: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'wall-1',
      side: 'left',
      region: 'wainscot',
    }
    const field: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'wall-1',
      side: 'left',
      region: 'field',
    }
    expect(surfaceKey(wainscot)).not.toBe(surfaceKey(field))
    expect(surfaceKey(wainscot)).not.toBe(surfaceKey(leftFace))
    expect(surfaceKey(field)).not.toBe(surfaceKey(leftFace))
  })

  it.each<readonly [string, SurfaceRef, string]>([
    ['a whole roof', { kind: 'roof-plane', roofId: 'r1' }, 'roof-plane:r1'],
    [
      'one edge of a roof',
      { kind: 'roof-plane', roofId: 'r1', edgeId: 'south' },
      'roof-plane:r1:south',
    ],
    [
      'the outside of a gable wall',
      { kind: 'gable-wall', roofId: 'r1', edgeId: 'east', side: 'outside' },
      'gable-wall:r1:east:outside',
    ],
    ['the trim of a roof', { kind: 'roof-trim', roofId: 'r1' }, 'roof-trim:r1'],
    ['the gutter lining of a roof', { kind: 'roof-gutter', roofId: 'r1' }, 'roof-gutter:r1'],
  ])('keys %s as its stable string', (_label, ref, key) => {
    expect(surfaceKey(ref)).toBe(key)
  })

  it.each<readonly [string, SurfaceRef, string]>([
    ['the floor of a porch', { kind: 'porch-floor', porchId: 'p1' }, 'porch-floor:p1'],
    ['the ceiling of a porch', { kind: 'porch-ceiling', porchId: 'p1' }, 'porch-ceiling:p1'],
    ['the whole roof of a porch', { kind: 'porch-roof', porchId: 'p1' }, 'porch-roof:p1'],
    [
      'one edge of a porch roof',
      { kind: 'porch-roof', porchId: 'p1', edgeId: 'south' },
      'porch-roof:p1:south',
    ],
    [
      'an upper plane of a porch roof by its edge and its tier',
      { kind: 'porch-roof', porchId: 'p1', edgeId: 'south', tier: 1 },
      'porch-roof:p1:south:upper-1',
    ],
    ['the deck of a porch roof', { kind: 'porch-roof-deck', porchId: 'p1' }, 'porch-roof-deck:p1'],
    ['the gutter lining of a porch', { kind: 'porch-gutter', porchId: 'p1' }, 'porch-gutter:p1'],
    [
      'the columns of a porch',
      { kind: 'porch-part', porchId: 'p1', part: 'columns' },
      'porch-part:p1:columns',
    ],
    [
      'the piers of a porch',
      { kind: 'porch-part', porchId: 'p1', part: 'piers' },
      'porch-part:p1:piers',
    ],
    [
      'the steps of a porch',
      { kind: 'porch-part', porchId: 'p1', part: 'steps' },
      'porch-part:p1:steps',
    ],
    [
      'the railing of a porch',
      { kind: 'porch-part', porchId: 'p1', part: 'railing' },
      'porch-part:p1:railing',
    ],
    [
      'the trim of a porch',
      { kind: 'porch-part', porchId: 'p1', part: 'trim' },
      'porch-part:p1:trim',
    ],
  ])('keys %s as its stable string', (_label, ref, key) => {
    expect(surfaceKey(ref)).toBe(key)
  })

  it('keeps the deck key of a porch roof apart from the key of a plane on an edge whose id is deck', () => {
    expect(surfaceKey({ kind: 'porch-roof-deck', porchId: 'p1' })).not.toBe(
      surfaceKey({ kind: 'porch-roof', porchId: 'p1', edgeId: 'deck' }),
    )
  })

  it('keys a chimney stack by its id', () => {
    expect(surfaceKey({ kind: 'chimney', chimneyId: 'c1' })).toBe('chimney:c1')
  })

  it('never keys a chimney stack like a wall face, floor, or ceiling with the same id', () => {
    const stack: SurfaceRef = { kind: 'chimney', chimneyId: 'wall-1' }
    const sameIdFloor: SurfaceRef = { kind: 'floor', floorId: 'wall-1' }
    const sameIdCeiling: SurfaceRef = { kind: 'ceiling', floorId: 'wall-1' }
    const sameIdFace: SurfaceRef = { kind: 'wall-face', wallId: 'wall-1', side: 'left' }
    const stackKey = surfaceKey(stack)
    expect(stackKey).not.toBe(surfaceKey(sameIdFloor))
    expect(stackKey).not.toBe(surfaceKey(sameIdCeiling))
    expect(stackKey).not.toBe(surfaceKey(sameIdFace))
  })
})

describe('surfaceKey of a wall face toward a room', () => {
  it('is the key of the same face without the room', () => {
    const towardRoom: SurfaceRef = { ...leftFace, towardRoom: 'room:record:b' }

    expect(surfaceKey(towardRoom)).toBe(surfaceKey(leftFace))
  })
})

describe('the paint keys of the surfaces of an outdoor face', () => {
  it.each<readonly [string, SurfaceRef, string]>([
    ['the cladding of a story', { kind: 'story-exterior', floorId: 'f1' }, 'story-exterior:f1'],
    [
      'the outdoor faces of one side of a wall',
      { kind: 'wall-face', wallId: 'w1', side: 'left', region: 'exterior' },
      'wall-face:w1:left:exterior',
    ],
  ])('keys %s as its stable string', (_label, ref, key) => {
    expect(surfaceKey(ref)).toBe(key)
  })

  it('names the floor as the owner of the key of a story cladding', () => {
    expect(surfaceKeyOwnerId(surfaceKey({ kind: 'story-exterior', floorId: 'f1' }))).toBe('f1')
  })

  it('names the facet as the owner of the key of its outdoor faces', () => {
    const ref: SurfaceRef = {
      kind: 'wall-face',
      wallId: 'bay:bay-1:facet:0',
      side: 'left',
      region: 'exterior',
    }
    expect(surfaceKeyOwnerId(surfaceKey(ref))).toBe('bay:bay-1:facet:0')
  })
})

describe('surfaceKey for the upper tier of a roof edge', () => {
  const lowerTier: SurfaceRef = { kind: 'roof-plane', roofId: 'r1', edgeId: 'south' }
  const upperTier: SurfaceRef = { kind: 'roof-plane', roofId: 'r1', edgeId: 'south', tier: 1 }
  const higherTier: SurfaceRef = { kind: 'roof-plane', roofId: 'r1', edgeId: 'south', tier: 2 }

  it('appends the tier after the edge id', () => {
    expect(surfaceKey(upperTier)).toBe('roof-plane:r1:south:upper-1')
  })

  it('keeps the key of an edge without a tier as stored projects have it', () => {
    expect(surfaceKey(lowerTier)).toBe('roof-plane:r1:south')
  })

  it('distinguishes two different tiers of one edge', () => {
    expect(surfaceKey(upperTier)).not.toBe(surfaceKey(higherTier))
  })

  it('distinguishes an upper tier from the lower plane of the same edge', () => {
    expect(surfaceKey(upperTier)).not.toBe(surfaceKey(lowerTier))
  })

  it('names the roof as the owner of the key', () => {
    expect(surfaceKeyOwnerId(surfaceKey(upperTier))).toBe('r1')
  })
})

describe('solidTreatment', () => {
  it('builds a solid surface treatment from a color and finish', () => {
    const color = colorFromHex('#9aa583')
    expect(solidTreatment(color, 'matte')).toEqual({
      kind: 'solid',
      color: colorFromHex('#9aa583'),
      finishId: 'matte',
    })
  })
})

describe('patternTreatment', () => {
  it('builds a pattern surface treatment from a pattern id, scale, and colors', () => {
    const oak = colorFromHex('#8a6240')
    const grain = colorFromHex('#6f4d31')
    expect(patternTreatment('plank', 150, [oak, grain])).toEqual({
      kind: 'pattern',
      patternId: 'plank',
      scale: 150,
      colors: [colorFromHex('#8a6240'), colorFromHex('#6f4d31')],
    })
  })
})

describe('surfaceTintHex', () => {
  it('uses the color of a solid treatment', () => {
    expect(surfaceTintHex(solidTreatment(colorFromHex('#9aa583'), 'matte'))).toBe(
      colorFromHex('#9aa583').srgbHex,
    )
  })

  it('uses the base (first) color of a pattern treatment', () => {
    const base = colorFromHex('#8a6240')
    const grain = colorFromHex('#6f4d31')
    expect(surfaceTintHex(patternTreatment('plank', 150, [base, grain]))).toBe(base.srgbHex)
  })
})

const lawnTexture: AssetReference = { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' }

describe('tiledImageTreatment', () => {
  it('a tiled-image treatment keeps its texture reference, rotation, and tint', () => {
    const tint = colorFromHex('#8a9a5b')
    expect(tiledImageTreatment(lawnTexture, { tint, rotation: 45 })).toEqual({
      kind: 'tiled-image',
      texture: { scope: 'pack:starter@1.0.0', contentHash: 'hash-lawn' },
      rotation: 45,
      tint: colorFromHex('#8a9a5b'),
    })
  })

  it('rotation defaults to zero', () => {
    const treatment = tiledImageTreatment(lawnTexture, { tint: colorFromHex('#8a9a5b') })
    expect(treatment).toMatchObject({ kind: 'tiled-image', rotation: 0 })
  })
})

describe('surfaceTint', () => {
  it('the tint of a tiled-image treatment is the color it shows without the image', () => {
    const tint = colorFromHex('#8a9a5b')
    const treatment = tiledImageTreatment(lawnTexture, { tint })
    expect(surfaceTint(treatment)).toEqual(tint)
    expect(surfaceTintHex(treatment)).toBe(tint.srgbHex)
  })

  it('a pattern treatment with no colors shows the neutral color of an unpainted surface', () => {
    expect(surfaceTint(patternTreatment('plank', 150, []))).toEqual(surfaceTint(undefined))
  })

  it('a surface with no treatment shows a light neutral color', () => {
    const { srgbHex } = surfaceTint(undefined)
    const channel = (start: number) => parseInt(srgbHex.slice(start, start + 2), 16)
    const [red, green, blue] = [channel(1), channel(3), channel(5)] as const
    expect(Math.max(red, green, blue) - Math.min(red, green, blue)).toBeLessThanOrEqual(16)
    expect(Math.min(red, green, blue)).toBeGreaterThan(128)
  })
})

describe('withoutPaintKeys', () => {
  const brick = solidTreatment(colorFromHex('#8a3b2a'), 'brick')
  const slate = solidTreatment(colorFromHex('#4a4f55'), 'slate')
  const planeKey = surfaceKey({ kind: 'roof-plane', roofId: 'a' })
  const trimKey = surfaceKey({ kind: 'roof-trim', roofId: 'a' })
  const floorKey = surfaceKey({ kind: 'floor', floorId: 'f' })
  const isRoofKey = (key: string): boolean => key !== floorKey

  it('drops the keys the predicate matches and keeps the rest', () => {
    const paint = { [planeKey]: slate, [trimKey]: slate, [floorKey]: brick }

    expect(withoutPaintKeys(paint, isRoofKey)).toEqual({ [floorKey]: brick })
  })

  it('returns the map it received when no key matches', () => {
    const paint = { [floorKey]: brick }

    expect(withoutPaintKeys(paint, isRoofKey)).toBe(paint)
  })

  it('returns undefined when every key goes', () => {
    expect(withoutPaintKeys({ [trimKey]: slate }, isRoofKey)).toBeUndefined()
  })

  it('returns undefined for an absent map', () => {
    expect(withoutPaintKeys(undefined, isRoofKey)).toBeUndefined()
  })
})

describe('the paint address of a finish region', () => {
  it.each(['room', 'story-exterior'] as const)(
    'keys a region of the %s scope by its id alone, which also owns the key',
    (kind) => {
      const scope =
        kind === 'room' ? { kind, roomRecordId: 'parlor' } : { kind, floorId: 'floor-1' }

      const ref = finishRegionRef({ id: 'dado', scope })
      const key = surfaceKey(ref)

      expect(ref).toEqual({ kind: 'finish-region', regionId: 'dado', scope: kind })
      expect(key).toBe('finish-region:dado')
      expect(surfaceKeyOwnerId(key)).toBe('dado')
    },
  )
})
