import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { SolarLightingProvider } from './solar-lighting-provider'
import { SHADOW_MAP_SIZE } from './lighting-rig'

describe('SolarLightingProvider backdrop', () => {
  it('shows the paper backdrop only where there is no sky, and restores the prior background on dispose', async () => {
    const PAPER = '#fbf7ef'
    const priorBackground = new THREE.Color('#123456')
    const backgroundHex = (scene: THREE.Scene): string | undefined =>
      scene.background instanceof THREE.Color ? scene.background.getHexString() : undefined

    const drafting = new THREE.Scene()
    drafting.background = priorBackground
    const draftingProvider = new SolarLightingProvider({
      sky: false,
      castShadow: false,
      backdrop: PAPER,
    })
    draftingProvider.apply(drafting)
    const backdropWhileApplied = backgroundHex(drafting)
    draftingProvider.dispose(drafting)

    const daylight = new THREE.Scene()
    daylight.background = priorBackground
    const daylightProvider = new SolarLightingProvider({
      sky: true,
      castShadow: true,
      shadowMapSize: SHADOW_MAP_SIZE,
      backdrop: PAPER,
    })
    daylightProvider.apply(daylight)
    await daylightProvider.whenReady()

    expect(backdropWhileApplied).toBe('fbf7ef')
    expect(drafting.background).toBe(priorBackground)
    expect(daylight.background).toBe(priorBackground)
  })

  it('leaves the background empty after dispose when the scene had none', () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider({
      sky: false,
      castShadow: false,
      backdrop: '#fbf7ef',
    })

    provider.apply(scene)
    const backdropWhileApplied = scene.background
    provider.dispose(scene)

    expect(backdropWhileApplied).toBeInstanceOf(THREE.Color)
    expect(scene.background).toBeNull()
  })
})
