import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  builtinSurfacePatterns,
  colorFromHex,
  getEntry,
  patternTiling,
  patternTreatment,
  solidTreatment,
  surfaceKey,
  type SurfacePattern,
} from '../../core'
import { countFrees } from '../scene/dispose-count-test-support'
import { isCacheHeld } from '../scene/dispose-object'
import { PhysicalMaterialProvider } from './physical-material-provider'
import type { SurfaceImage } from './surface-image'

const WALL_REF = { kind: 'wall-face', wallId: 'w1', side: 'left' } as const
const PAINT_HEX = '#3366cc'

describe('SurfaceMaterialProvider ownership', () => {
  it('holds each material it returns and frees each cached one exactly once on dispose', () => {
    const paint = { [surfaceKey(WALL_REF)]: solidTreatment(colorFromHex(PAINT_HEX), 'matte') }
    const provider = new PhysicalMaterialProvider({ paint })
    const neutral = provider.material('interiorFace')
    const painted = provider.material('interiorFace', WALL_REF)
    const counts = countFrees([neutral, painted])

    expect(isCacheHeld(neutral)).toBe(true)
    expect(isCacheHeld(painted)).toBe(true)

    provider.dispose()
    provider.dispose()

    expect(counts.get(neutral)).toBe(1)
    expect(counts.get(painted)).toBe(1)
  })
})

const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const FLOOR_ELEVATION = 2700
const PLANK_UNIT_SIZE = 150

function plankPattern(): SurfacePattern {
  const plank = getEntry(builtinSurfacePatterns, 'plank')
  if (plank === undefined) throw new Error('missing builtin pattern plank')
  return plank
}

function plankFloorProvider(scale: number, images: Record<string, SurfaceImage> = {}) {
  const treatment = patternTreatment('plank', scale, plankPattern().colors)
  return new PhysicalMaterialProvider({
    paint: { [surfaceKey(FLOOR_REF)]: treatment },
    images,
    floorElevation: FLOOR_ELEVATION,
  })
}

describe('SurfaceMaterialProvider pattern placement', () => {
  it('lays a pattern floor at the repeat cell of its motif for the unit size it was saved at', () => {
    const placement = plankFloorProvider(PLANK_UNIT_SIZE).placement('top', FLOOR_REF)

    expect(placement?.tileSize).toEqual(patternTiling(plankPattern().motif, PLANK_UNIT_SIZE))
    expect(placement?.tileSize).toEqual({ width: 1200, height: 300 })
    expect(placement?.rotationDeg).toBe(0)
    expect(placement?.floorElevation).toBe(FLOOR_ELEVATION)
  })

  it('doubles both dimensions of the repeat cell when the unit size doubles', () => {
    const placement = plankFloorProvider(PLANK_UNIT_SIZE * 2).placement('top', FLOOR_REF)

    expect(placement?.tileSize).toEqual({ width: 2400, height: 600 })
  })

  it('falls back to the repeat cell when the saved unit size is 0', () => {
    const placement = plankFloorProvider(0).placement('top', FLOOR_REF)

    expect(placement?.tileSize).toEqual({ width: 1200, height: 300 })
  })

  it('prefers the placement of an image on the same surface to that of its pattern', () => {
    const tileSize = { width: 600, height: 300 }
    const image: SurfaceImage = {
      appearance: { texture: new THREE.Texture(), tileSize },
      rotationDeg: 90,
    }
    const provider = plankFloorProvider(PLANK_UNIT_SIZE, { [surfaceKey(FLOOR_REF)]: image })

    expect(provider.placement('top', FLOOR_REF)).toEqual({
      tileSize,
      rotationDeg: 90,
      floorElevation: FLOOR_ELEVATION,
    })
  })

  it('gives no placement to a pattern surface whose pattern id is not registered', () => {
    const treatment = patternTreatment('no-such-pattern', PLANK_UNIT_SIZE, plankPattern().colors)
    const provider = new PhysicalMaterialProvider({ paint: { [surfaceKey(FLOOR_REF)]: treatment } })

    expect(provider.placement('top', FLOOR_REF)).toBeUndefined()
  })

  it('gives no placement to a solid surface', () => {
    const paint = { [surfaceKey(FLOOR_REF)]: solidTreatment(colorFromHex('#3366cc'), 'matte') }

    expect(new PhysicalMaterialProvider({ paint }).placement('top', FLOOR_REF)).toBeUndefined()
  })
})
