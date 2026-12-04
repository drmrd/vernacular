import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { MAX_SHADOW_TEXEL_MM, boundsRadius as halfDiagonal, shadowFitBounds } from '../../core'
import type { Bounds3 } from '../../core'
import { addGroundPlane, groundExtent } from '../scene/ground-plane'
import { SolarLightingProvider } from './solar-lighting-provider'
import { SHADOW_MAP_SIZE } from './lighting-rig'
import {
  RELATIVE_PRECISION,
  SMALLER_SHADOW_MAP_SIZE,
  findSun,
  winterAfternoonLighting,
} from './solar-lighting-test-support'

describe('SolarLightingProvider shadow fit radius cap', () => {
  // Casters well inside the 1024 cap, over a wide lawn: only the shadow on the ground reaches
  // past the cap, since the cap shrinks the ground extent and never cuts the casters.
  const cappedCasters: Bounds3 = {
    min: { x: 0, y: 0, z: -6000 },
    max: { x: 8000, y: 4000, z: 0 },
  }
  const lawnScene = (): THREE.Scene => {
    const scene = new THREE.Scene()
    const lawnBase = new THREE.Mesh(new THREE.BoxGeometry(12000, 100, 12000))
    lawnBase.position.set(4000, 0, -3000)
    scene.add(lawnBase)
    addGroundPlane(scene)
    return scene
  }
  const fullFit = (): number =>
    halfDiagonal(
      shadowFitBounds({
        casters: cappedCasters,
        ground: groundExtent(lawnScene()),
        sunDirection: winterAfternoonLighting.sunDirection,
        maxRadius: Infinity,
      }),
    )
  const fittedHalfWidth = (shadowMapSize: number): number => {
    const scene = lawnScene()
    const provider = new SolarLightingProvider({ sky: false, castShadow: true, shadowMapSize })
    provider.apply(scene)
    provider.update(scene, winterAfternoonLighting, cappedCasters)
    return findSun(scene).shadow.camera.right
  }

  it('clamps the fit radius to the texel cap of a 1024 shadow map', () => {
    expect(halfDiagonal(cappedCasters)).toBeLessThan(MAX_SHADOW_TEXEL_MM * 512)
    expect(fullFit()).toBeGreaterThan(MAX_SHADOW_TEXEL_MM * 512)

    const clamped = fittedHalfWidth(SMALLER_SHADOW_MAP_SIZE)

    expect(clamped).toBeCloseTo(MAX_SHADOW_TEXEL_MM * 512, RELATIVE_PRECISION)
  })

  it('fits the same scene unclamped on a 2048 shadow map', () => {
    expect(fullFit()).toBeLessThan(MAX_SHADOW_TEXEL_MM * 1024)

    expect(fittedHalfWidth(SHADOW_MAP_SIZE)).toBeCloseTo(fullFit(), RELATIVE_PRECISION)
  })
})
