import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { SolarLightingProvider } from './solar-lighting-provider'
import { DEFAULT_DRAFTING_BACKDROP } from '../../core'
import { SHADOW_MAP_SIZE } from './lighting-rig'
import {
  displayChannelsOf,
  displayedChannelsAfterNeutral,
  largestChannelGap,
} from '../../core/environment/neutral-tone-map-test-support'

const PAPER = '#fbf7ef'

function draftingProvider(): SolarLightingProvider {
  return new SolarLightingProvider({ sky: false, castShadow: false, backdrop: PAPER })
}

describe('SolarLightingProvider backdrop', () => {
  it('draws the paper backdrop as the paper color after Neutral tone mapping', () => {
    const scene = new THREE.Scene()

    draftingProvider().apply(scene)

    expect(scene.background).toBeInstanceOf(THREE.Color)
    const { r, g, b } = scene.background as THREE.Color
    const shown = displayedChannelsAfterNeutral([r, g, b])
    expect(largestChannelGap(shown, displayChannelsOf(PAPER))).toBeLessThanOrEqual(1)
  })

  it.each([
    ['an rgb() function', 'rgb(251, 247, 239)', '#fbf7ef'],
    ['a named color', 'linen', '#faf0e6'],
  ])('accepts %s as the backdrop, drawing what the equivalent hex draws', (_form, css, hex) => {
    const expected = new THREE.Scene()
    const scene = new THREE.Scene()
    new SolarLightingProvider({ sky: false, castShadow: false, backdrop: hex }).apply(expected)

    new SolarLightingProvider({ sky: false, castShadow: false, backdrop: css }).apply(scene)

    const { r, g, b } = scene.background as THREE.Color
    const want = expected.background as THREE.Color
    expect([r, g, b].map((c) => Number(c.toFixed(3)))).toEqual(
      [want.r, want.g, want.b].map((c) => Number(c.toFixed(3))),
    )
  })

  it.each([
    ['an oklch() function', 'oklch(0.9 0.02 90)'],
    ['a color-mix() function', 'color-mix(in srgb, red, blue)'],
    ['text that is not a color', 'not-a-color'],
    ['a space-separated rgb() function', 'rgb(251 247 239)'],
  ])('draws the default paper, without throwing, when the backdrop is %s', (_form, unreadable) => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const expected = new THREE.Scene()
    const scene = new THREE.Scene()
    new SolarLightingProvider({
      sky: false,
      castShadow: false,
      backdrop: DEFAULT_DRAFTING_BACKDROP,
    }).apply(expected)

    expect(() =>
      new SolarLightingProvider({ sky: false, castShadow: false, backdrop: unreadable }).apply(
        scene,
      ),
    ).not.toThrow()

    const { r, g, b } = scene.background as THREE.Color
    const want = expected.background as THREE.Color
    expect([r, g, b]).toEqual([want.r, want.g, want.b])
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
