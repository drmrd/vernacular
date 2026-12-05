import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { builtinFinishes, colorFromHex, getEntry, solidTreatment, surfaceKey } from '../../core'
import { countFrees } from '../scene/dispose-count-test-support'
import { PhysicalMaterialProvider } from './physical-material-provider'
import { slabTopDepthBiasParameters } from './role-appearance'
import type { SurfaceImage } from './surface-image'

const LIGHT_COLOR = { r: 1, g: 0.8, b: 0.6 }
const WALL_REF = { kind: 'wall-face', wallId: 'w1', side: 'left' } as const
const OTHER_WALL_REF = { kind: 'wall-face', wallId: 'w2', side: 'left' } as const
const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const PAINT_HEX = '#3366cc'
const TILE_SIZE = { width: 600, height: 300 }
const ROTATION_DEG = 90
const FLOOR_ELEVATION = 2700

function imageFor(texture: THREE.Texture): SurfaceImage {
  return { appearance: { texture, tileSize: TILE_SIZE }, rotationDeg: ROTATION_DEG }
}

function providerWithImage(texture: THREE.Texture, floorElevation?: number) {
  return new PhysicalMaterialProvider({
    lightColor: LIGHT_COLOR,
    images: { [surfaceKey(WALL_REF)]: imageFor(texture) },
    floorElevation,
  })
}

describe('a surface that has a ready image', () => {
  it('a surface with an image draws the image over a white base', () => {
    const texture = new THREE.Texture()
    const provider = providerWithImage(texture)

    const material = provider.material('interiorFace', WALL_REF) as THREE.MeshStandardMaterial

    expect(material.map).toBe(texture)
    expect(material.color.equals(new THREE.Color(1, 1, 1))).toBe(true)
    expect(material.name).toBe('interiorFace')
    expect(material.roughness).toBe(getEntry(builtinFinishes, 'matte')?.roughness)
  })

  it('a floor top with an image keeps the slab-top depth bias', () => {
    const texture = new THREE.Texture()
    const provider = new PhysicalMaterialProvider({
      lightColor: LIGHT_COLOR,
      images: { [surfaceKey(FLOOR_REF)]: imageFor(texture) },
    })

    const material = provider.material('top', FLOOR_REF)

    expect((material as THREE.MeshStandardMaterial).map).toBe(texture)
    const bias = slabTopDepthBiasParameters()
    expect(material.polygonOffset).toBe(true)
    expect(material.polygonOffsetFactor).toBe(bias.polygonOffsetFactor)
    expect(material.polygonOffsetUnits).toBe(bias.polygonOffsetUnits)
  })

  it('a wall face with an image has no depth bias', () => {
    const provider = providerWithImage(new THREE.Texture())

    expect(provider.material('interiorFace', WALL_REF).polygonOffset).toBe(false)
  })

  it('a surface with an image and a paint treatment draws the image', () => {
    const texture = new THREE.Texture()
    const provider = new PhysicalMaterialProvider({
      lightColor: LIGHT_COLOR,
      paint: { [surfaceKey(WALL_REF)]: solidTreatment(colorFromHex(PAINT_HEX), 'matte') },
      images: { [surfaceKey(WALL_REF)]: imageFor(texture) },
    })

    const material = provider.material('interiorFace', WALL_REF) as THREE.MeshStandardMaterial

    expect(material.map).toBe(texture)
    expect(material.color.equals(new THREE.Color(1, 1, 1))).toBe(true)
  })

  it('a surface with no image draws as before', () => {
    const paint = { [surfaceKey(WALL_REF)]: solidTreatment(colorFromHex(PAINT_HEX), 'matte') }
    const withImages = new PhysicalMaterialProvider({
      lightColor: LIGHT_COLOR,
      paint,
      images: { [surfaceKey(OTHER_WALL_REF)]: imageFor(new THREE.Texture()) },
    })
    const withoutImages = new PhysicalMaterialProvider({ lightColor: LIGHT_COLOR, paint })
    const cases = [
      ['interiorFace', WALL_REF],
      ['top', FLOOR_REF],
    ] as const

    for (const [role, ref] of cases) {
      const actual = withImages.material(role, ref) as THREE.MeshPhysicalMaterial
      const expected = withoutImages.material(role, ref) as THREE.MeshPhysicalMaterial
      expect(actual.map).toBeNull()
      expect(actual.constructor).toBe(expected.constructor)
      expect(actual.color.equals(expected.color)).toBe(true)
      expect(actual.roughness).toBe(expected.roughness)
      expect(actual.sheen).toBe(expected.sheen)
      expect(actual.specularIntensity).toBe(expected.specularIntensity)
      expect(actual.polygonOffset).toBe(expected.polygonOffset)
      expect(actual.name).toBe(role)
    }
    expect(
      (withImages.material('interiorFace', WALL_REF) as THREE.MeshPhysicalMaterial).color.equals(
        new THREE.Color(PAINT_HEX),
      ),
    ).toBe(true)
  })

  it('the same surface gets the same material twice', () => {
    const provider = providerWithImage(new THREE.Texture())

    const first = provider.material('interiorFace', WALL_REF)
    const second = provider.material('interiorFace', WALL_REF)

    expect((first as THREE.MeshStandardMaterial).map).not.toBeNull()
    expect(second).toBe(first)
  })

  it('disposing the provider frees the material and leaves the texture open', () => {
    const texture = new THREE.Texture()
    const provider = providerWithImage(texture)
    const material = provider.material('interiorFace', WALL_REF)
    const counts = countFrees([material, texture])

    provider.dispose()

    expect((material as THREE.MeshStandardMaterial).map).toBe(texture)
    expect(counts.get(material)).toBe(1)
    expect(counts.get(texture)).toBe(0)
  })

  it('placement reports the tile size, rotation, and floor elevation', () => {
    const provider = providerWithImage(new THREE.Texture(), FLOOR_ELEVATION)

    expect(provider.placement('interiorFace', WALL_REF)).toEqual({
      tileSize: TILE_SIZE,
      rotationDeg: ROTATION_DEG,
      floorElevation: FLOOR_ELEVATION,
    })
  })

  it('placement reports a floor elevation of zero by default', () => {
    const provider = providerWithImage(new THREE.Texture())

    expect(provider.placement('interiorFace', WALL_REF)?.floorElevation).toBe(0)
  })

  it('placement is undefined for a surface with no image', () => {
    const provider = providerWithImage(new THREE.Texture())

    expect(provider.placement('interiorFace', OTHER_WALL_REF)).toBeUndefined()
    expect(provider.placement('interiorFace')).toBeUndefined()
  })
})
