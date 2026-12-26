import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { NeutralMaterialProvider } from './neutral-material-provider'

const STONE_COLOR = 0xb8b4a8
const DECK_SURFACE = { kind: 'porch-floor', porchId: 'porch-1' } as const

function stoneMaterial(): THREE.MeshStandardMaterial {
  return new NeutralMaterialProvider().material('stone') as THREE.MeshStandardMaterial
}

describe('NeutralMaterialProvider stone role', () => {
  it('gives the stone role its own color and name', () => {
    const material = stoneMaterial()

    expect(material).toBeInstanceOf(THREE.Material)
    expect(material.name).toBe('stone')
    expect(material.color.getHex()).toBe(STONE_COLOR)
  })

  it('draws stone on the front side, opaque and unbiased in depth', () => {
    const material = stoneMaterial()

    expect(material.side).toBe(THREE.FrontSide)
    expect(material.transparent).toBe(false)
    expect(material.polygonOffset).toBe(false)
  })

  it('returns the same stone material for the same reference', () => {
    const provider = new NeutralMaterialProvider()

    expect(provider.material('stone', DECK_SURFACE)).toBe(provider.material('stone', DECK_SURFACE))
    expect(provider.material('stone')).toBe(provider.material('stone'))
  })
})
