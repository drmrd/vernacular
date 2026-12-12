import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { NeutralMaterialProvider } from './neutral-material-provider'

const DECKING_COLOR = 0x9a8f80
const DECK_SURFACE = { kind: 'porch-floor', porchId: 'porch-1' } as const

function deckingMaterial(): THREE.MeshStandardMaterial {
  return new NeutralMaterialProvider().material('decking') as THREE.MeshStandardMaterial
}

describe('NeutralMaterialProvider decking role', () => {
  it('gives the decking role its own color and name', () => {
    const material = deckingMaterial()

    expect(material).toBeInstanceOf(THREE.Material)
    expect(material.name).toBe('decking')
    expect(material.color.getHex()).toBe(DECKING_COLOR)
  })

  it('draws decking on the front side, opaque and unbiased in depth', () => {
    const material = deckingMaterial()

    expect(material.side).toBe(THREE.FrontSide)
    expect(material.transparent).toBe(false)
    expect(material.polygonOffset).toBe(false)
  })

  it('returns the same decking material for the same reference', () => {
    const provider = new NeutralMaterialProvider()

    expect(provider.material('decking', DECK_SURFACE)).toBe(
      provider.material('decking', DECK_SURFACE),
    )
    expect(provider.material('decking')).toBe(provider.material('decking'))
  })
})
