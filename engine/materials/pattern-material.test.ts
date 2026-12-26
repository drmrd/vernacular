import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import {
  PATTERN_RASTER_SIZE,
  builtinSurfacePatterns,
  colorFromHex,
  getEntry,
  patternTreatment,
  rasterPattern,
  surfaceKey,
  surfaceTintHex,
  type SurfacePattern,
} from '../../core'
import { PhysicalMaterialProvider } from './physical-material-provider'

const ROOF_REF = { kind: 'roof-plane', roofId: 'r1' } as const
const OTHER_ROOF_REF = { kind: 'roof-plane', roofId: 'r2' } as const
const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const UNIT_SIZE = 200

function builtin(id: string): SurfacePattern {
  const pattern = getEntry(builtinSurfacePatterns, id)
  if (pattern === undefined) throw new Error(`missing builtin pattern ${id}`)
  return pattern
}

function mapOf(material: THREE.MeshStandardMaterial): THREE.DataTexture {
  expect(material.map).toBeInstanceOf(THREE.DataTexture)
  return material.map as THREE.DataTexture
}

describe('pattern materials', () => {
  const slate = builtin('slate')
  const slateTreatment = patternTreatment('slate', UNIT_SIZE, slate.colors)
  const slateProvider = (): PhysicalMaterialProvider =>
    new PhysicalMaterialProvider({ paint: { [surfaceKey(ROOF_REF)]: slateTreatment } })

  it('draws a pattern surface with a texture holding the motif raster in the treatment colors', () => {
    const material = slateProvider().material('top', ROOF_REF)

    expect(material).toBeInstanceOf(THREE.MeshStandardMaterial)
    const image = mapOf(material as THREE.MeshStandardMaterial).image
    const raster = rasterPattern(slate.motif, slate.colors)
    expect(image.width).toBe(PATTERN_RASTER_SIZE)
    expect(image.height).toBe(PATTERN_RASTER_SIZE)
    expect(image.data).toEqual(raster.pixels)
  })

  it('gives the pattern texture the same settings as a decoded color image', () => {
    const material = slateProvider().material('top', ROOF_REF)

    const texture = mapOf(material as THREE.MeshStandardMaterial)
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace)
    expect(texture.wrapS).toBe(THREE.RepeatWrapping)
    expect(texture.wrapT).toBe(THREE.RepeatWrapping)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter)
    expect(texture.flipY).toBe(false)
  })

  it('shows the texture on a white base with the registry roughness and the pattern id', () => {
    const material = slateProvider().material('top', ROOF_REF) as THREE.MeshStandardMaterial

    expect(material.color.getHexString()).toBe('ffffff')
    expect(material.roughness).toBe(slate.roughness)
    expect(material.userData).toEqual({ patternId: 'slate' })
  })

  it('draws a floor pattern with a texture as well', () => {
    const plank = builtin('plank')
    const paint = { [surfaceKey(FLOOR_REF)]: patternTreatment('plank', 150, plank.colors) }
    const provider = new PhysicalMaterialProvider({ paint })

    const material = provider.material('top', FLOOR_REF) as THREE.MeshStandardMaterial

    expect(mapOf(material)).toBeInstanceOf(THREE.DataTexture)
    expect(material.roughness).toBe(plank.roughness)
  })

  it('gives a plank floor a texture four times as wide as high, to hold its end joints', () => {
    const plank = builtin('plank')
    const paint = { [surfaceKey(FLOOR_REF)]: patternTreatment('plank', 150, plank.colors) }
    const provider = new PhysicalMaterialProvider({ paint })

    const material = provider.material('top', FLOOR_REF) as THREE.MeshStandardMaterial

    const image = mapOf(material).image
    expect([image.width, image.height]).toEqual([1024, 256])
    expect(image.data).toHaveLength(4 * 1024 * 256)
  })

  it('shares one texture between surfaces with the same pattern and colors', () => {
    const colors = [colorFromHex('#112233'), colorFromHex('#445566')]
    const otherColors = [colorFromHex('#aabbcc'), colorFromHex('#445566')]
    const paint = {
      [surfaceKey(ROOF_REF)]: patternTreatment('slate', UNIT_SIZE, colors),
      [surfaceKey(OTHER_ROOF_REF)]: patternTreatment('slate', UNIT_SIZE * 2, colors),
      [surfaceKey(FLOOR_REF)]: patternTreatment('slate', UNIT_SIZE, otherColors),
    }
    const provider = new PhysicalMaterialProvider({ paint })

    const first = provider.material('top', ROOF_REF) as THREE.MeshStandardMaterial
    const second = provider.material('top', OTHER_ROOF_REF) as THREE.MeshStandardMaterial
    const recolored = provider.material('top', FLOOR_REF) as THREE.MeshStandardMaterial

    expect(mapOf(second)).toBe(mapOf(first))
    expect(mapOf(recolored)).not.toBe(mapOf(first))
  })

  it('keeps a registered pattern with an empty color list as a flat tint without a texture', () => {
    const treatment = patternTreatment('slate', UNIT_SIZE, [])
    const provider = new PhysicalMaterialProvider({ paint: { [surfaceKey(ROOF_REF)]: treatment } })

    const material = provider.material('top', ROOF_REF) as THREE.MeshStandardMaterial

    expect(material.map).toBeNull()
  })

  it('keeps an unknown pattern id as a flat tint without a texture', () => {
    const treatment = patternTreatment('no-such-pattern', UNIT_SIZE, [colorFromHex('#336699')])
    const provider = new PhysicalMaterialProvider({ paint: { [surfaceKey(ROOF_REF)]: treatment } })

    const material = provider.material('top', ROOF_REF) as THREE.MeshStandardMaterial

    expect(material.map).toBeNull()
    expect(`#${material.color.getHexString()}`).toBe(surfaceTintHex(treatment))
  })
})
