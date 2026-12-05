import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { SolarLightingProvider } from './solar-lighting-provider'
import { SHADOW_MAP_SIZE } from './lighting-rig'

const PAPER = '#fbf7ef'

function draftingProvider(): SolarLightingProvider {
  return new SolarLightingProvider({ sky: false, castShadow: false, backdrop: PAPER })
}

describe('SolarLightingProvider backdrop', () => {
  it('shows the paper backdrop while drafting is applied', () => {
    const scene = new THREE.Scene()

    draftingProvider().apply(scene)

    expect(scene.background).toBeInstanceOf(THREE.Color)
    expect((scene.background as THREE.Color).getHexString()).toBe('fbf7ef')
  })

  it('restores the prior background on dispose', () => {
    const priorBackground = new THREE.Color('#123456')
    const scene = new THREE.Scene()
    scene.background = priorBackground
    const provider = draftingProvider()

    provider.apply(scene)
    provider.dispose(scene)

    expect(scene.background).toBe(priorBackground)
  })

  it('leaves the background empty after dispose when the scene had none', () => {
    const scene = new THREE.Scene()
    const provider = draftingProvider()

    provider.apply(scene)
    provider.dispose(scene)

    expect(scene.background).toBeNull()
  })

  it('ignores the backdrop where there is a sky', async () => {
    const priorBackground = new THREE.Color('#123456')
    const scene = new THREE.Scene()
    scene.background = priorBackground
    const provider = new SolarLightingProvider({
      sky: true,
      castShadow: true,
      shadowMapSize: SHADOW_MAP_SIZE,
      backdrop: PAPER,
    })

    provider.apply(scene)
    await provider.whenReady()

    expect(scene.background).toBe(priorBackground)
  })
})
