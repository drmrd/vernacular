import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  builtinSurfacePatterns,
  colorFromHex,
  getEntry,
  patternTreatment,
  surfaceKey,
} from '../../core'
import { disposeObject, isCacheHeld } from '../scene/dispose-object'
import { PhysicalMaterialProvider } from './physical-material-provider'

const ROOF_REF = { kind: 'roof-plane', roofId: 'r1' } as const
const OTHER_ROOF_REF = { kind: 'roof-plane', roofId: 'r2' } as const
const FLOOR_REF = { kind: 'floor', floorId: 'f1' } as const
const UNIT_SIZE = 200

const colors = [colorFromHex('#112233'), colorFromHex('#445566')]
const plankColors = getEntry(builtinSurfacePatterns, 'plank')?.colors ?? colors

function providerWithTwoPatterns(): PhysicalMaterialProvider {
  return new PhysicalMaterialProvider({
    paint: {
      [surfaceKey(ROOF_REF)]: patternTreatment('slate', UNIT_SIZE, colors),
      [surfaceKey(FLOOR_REF)]: patternTreatment('plank', UNIT_SIZE, plankColors),
    },
  })
}

function textureOf(
  provider: PhysicalMaterialProvider,
  ref: typeof ROOF_REF | typeof OTHER_ROOF_REF | typeof FLOOR_REF,
) {
  return (provider.material('top', ref) as THREE.MeshStandardMaterial).map as THREE.Texture
}

/** How often each texture's `dispose` event fires. */
function countDisposals(textures: THREE.Texture[]): Map<THREE.Texture, number> {
  const counts = new Map<THREE.Texture, number>()
  for (const texture of textures) {
    counts.set(texture, 0)
    texture.addEventListener('dispose', () => counts.set(texture, (counts.get(texture) ?? 0) + 1))
  }
  return counts
}

describe('the lifecycle of pattern textures a provider draws', () => {
  it('frees every pattern texture it drew once on dispose and nothing more on a second dispose', () => {
    const provider = providerWithTwoPatterns()
    const drawn = [textureOf(provider, ROOF_REF), textureOf(provider, FLOOR_REF)]
    const disposals = countDisposals(drawn)

    provider.dispose()
    provider.dispose()

    expect(drawn[0]).not.toBe(drawn[1])
    expect([...disposals.values()]).toEqual([1, 1])
  })

  it('marks a pattern texture held so a scene tree walk never frees it', () => {
    const provider = providerWithTwoPatterns()
    const material = provider.material('top', ROOF_REF) as THREE.MeshStandardMaterial
    const texture = material.map as THREE.Texture
    const disposals = countDisposals([texture])

    disposeObject(new THREE.Mesh(new THREE.BufferGeometry(), material))

    expect(isCacheHeld(texture)).toBe(true)
    expect(disposals.get(texture)).toBe(0)
  })

  it('shares one texture between surfaces with the same pattern and colors and frees it once', () => {
    const provider = new PhysicalMaterialProvider({
      paint: {
        [surfaceKey(ROOF_REF)]: patternTreatment('slate', UNIT_SIZE, colors),
        [surfaceKey(OTHER_ROOF_REF)]: patternTreatment('slate', UNIT_SIZE * 2, colors),
      },
    })
    const first = textureOf(provider, ROOF_REF)
    const second = textureOf(provider, OTHER_ROOF_REF)
    const disposals = countDisposals([first])

    expect(second).toBe(first)
    expect(provider.heldTextures()).toHaveLength(1)

    provider.dispose()

    expect(provider.heldTextures()).toEqual([])
    expect(disposals.get(first)).toBe(1)
  })

  it('lists the drawn pattern textures as held and none after dispose', () => {
    const provider = providerWithTwoPatterns()
    const drawn = [textureOf(provider, ROOF_REF), textureOf(provider, FLOOR_REF)]

    expect(provider.heldTextures()).toHaveLength(2)
    expect(provider.heldTextures()).toEqual(expect.arrayContaining(drawn))

    provider.dispose()

    expect(provider.heldTextures()).toEqual([])
  })
})
