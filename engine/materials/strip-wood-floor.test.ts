import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  builtinFloorPatterns,
  getEntry,
  rasterPattern,
  surfaceKey,
  treatmentForPattern,
  type SurfacePattern,
} from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'

const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const STRIP_LENGTH = 900
const STRIP_WIDTH = 57
const COURSES_IN_ONE_REPEAT = 2

function woodStrip(): SurfacePattern {
  const pattern = getEntry(builtinFloorPatterns, 'wood-strip')
  if (pattern === undefined) throw new Error('missing builtin pattern wood-strip')
  return pattern
}

function stripFloorProvider(): PhysicalMaterialProvider {
  const paint = { [surfaceKey(FLOOR_REF)]: treatmentForPattern(woodStrip()) }
  return new PhysicalMaterialProvider({ paint })
}

describe('a floor finished in wood strip', () => {
  it('is laid in the 3D view in courses 57 millimeters wide', () => {
    const placement = stripFloorProvider().placement('top', FLOOR_REF)

    expect(placement?.tileSize).toEqual({
      width: STRIP_LENGTH,
      height: STRIP_WIDTH * COURSES_IN_ONE_REPEAT,
    })
  })

  it('is drawn in the 3D view with the pixels of the wood strip pattern', () => {
    const material = stripFloorProvider().material('top', FLOOR_REF) as THREE.MeshStandardMaterial

    expect(material.map).toBeInstanceOf(THREE.DataTexture)
    const drawn = (material.map as THREE.DataTexture).image.data as Uint8ClampedArray
    const { motif, colors } = woodStrip()
    const { pixels } = rasterPattern(motif, colors)
    expect(drawn).toHaveLength(pixels.length)
    // A diff of two whole rasters takes minutes to report, so name the first wrong byte instead.
    expect(pixels.findIndex((byte, index) => drawn[index] !== byte)).toBe(-1)
  })
})
