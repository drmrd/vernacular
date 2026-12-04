import type * as THREE from 'three'

import {
  MAX_SHADOW_TEXEL_MM,
  shadowFitBounds,
  type Bounds3,
  type EnvironmentLighting,
} from '../../core'
import { groundExtent } from '../scene/ground-plane'

import type { LightingProvider } from './lighting-provider'
import {
  asScene,
  buildLightingRig,
  disposeLightingRig,
  fitSunShadowToDirection,
  SHADOW_MAP_SIZE,
  setSunAndSkyColor,
  setSunIntensity,
  type LightingRig,
} from './lighting-rig'
import { attachSkyEnvironment, updateSkyEnvironment } from './sky-environment'
import { createSkyEnvironmentTexture } from './sky-environment-map'

/**
 * The largest radius the sun's shadow frustum may fit, set by the coarsest shadow texel allowed.
 */
const MAX_SHADOW_FIT_RADIUS_MM = (MAX_SHADOW_TEXEL_MM * SHADOW_MAP_SIZE) / 2

/** Fits the sun's shadow frustum to the casters and the stretch of ground their shadow reaches. */
function fitSunShadowToCastersAndGround(
  scene: THREE.Object3D,
  lighting: EnvironmentLighting,
  bounds: Bounds3,
): void {
  const fit = shadowFitBounds({
    casters: bounds,
    ground: groundExtent(scene),
    sunDirection: lighting.sunDirection,
    maxRadius: MAX_SHADOW_FIT_RADIUS_MM,
  })
  fitSunShadowToDirection(scene, lighting.sunDirection, fit)
}

/**
 * Gives a rig the environment map without the visible sky. The map carries the ambient, so the
 * hemisphere fill zeroes, as it does when the sky attaches.
 */
function attachEnvironmentWithoutSky(scene: THREE.Object3D, rig: LightingRig): void {
  rig.fill.intensity = 0
  const environment = createSkyEnvironmentTexture()
  rig.environment = environment
  const renderScene = asScene(scene)
  if (renderScene === undefined) return
  renderScene.environment = environment
}

/** What a view style asks of the solar provider: whether it draws the sky and how its sun casts. */
export interface SolarLightingOptions {
  readonly sky: boolean
  readonly castShadow: boolean
  readonly shadowMapSize: number
}

/**
 * Solar-aware lighting under the LightingProvider contract: `apply` builds the same
 * sun-plus-sky rig as the basic provider, and `update` re-aims and re-tints it from a
 * computed EnvironmentLighting so the light follows the site, date, and time. The sun's
 * intensity is the environment `sunLevel`, which carries the fade along the
 * light's path (0 at and below the horizon), so night scenes stay lit by the sky's environment
 * map rather than the fill, which the daylight style zeroes.
 */
export class SolarLightingProvider implements LightingProvider {
  private rig: LightingRig | null = null
  private skyAttachmentReady: Promise<void> | null = null

  constructor(private readonly options: SolarLightingOptions) {}

  apply(scene: THREE.Object3D): void {
    // The sun starts dark: `update` sets its level from the environment lighting, and both run in
    // layout effects of one React commit, so no frame renders between them.
    this.rig = buildLightingRig(scene, 0, this.options.castShadow)
    const { shadowMapSize } = this.options
    this.rig.sun.shadow.mapSize.set(shadowMapSize, shadowMapSize)
    // The visible sky loads off the startup path, so `apply` stores its attach promise rather
    // than awaiting it, which keeps `apply` synchronous. `dispose` clears the stored promise,
    // which abandons the attach if it is still in flight. attachSkyEnvironment never rejects: a
    // failed chunk load (e.g. after a redeploy) is caught and warned about inside it, so callers
    // that skip `whenReady` discard nothing but a resolved promise.
    if (this.options.sky) {
      this.skyAttachmentReady = attachSkyEnvironment(scene, this.rig)
    } else {
      attachEnvironmentWithoutSky(scene, this.rig)
    }
  }

  /**
   * Resolves once the lazily loaded visible sky has attached to the scene, or immediately
   * if `apply` has not run yet or the provider has since been disposed.
   */
  whenReady(): Promise<void> {
    return this.skyAttachmentReady ?? Promise.resolve()
  }

  /**
   * Re-tints the sun and sky, re-aims the sun and refits its shadow frustum to the casters
   * and their shadow on the ground when the scene has bounds (a null bounds skips the refit
   * per the LightingProvider contract), and sets the sun's intensity to the environment
   * `sunLevel`.
   */
  update(scene: THREE.Object3D, lighting: EnvironmentLighting, bounds: Bounds3 | null): void {
    const rig = this.rig
    if (rig === null) return
    setSunAndSkyColor(scene, lighting.sunColor, lighting.skyColor)
    if (bounds !== null) fitSunShadowToCastersAndGround(scene, lighting, bounds)
    setSunIntensity(scene, lighting.sunLevel)
    updateSkyEnvironment(rig, lighting)
  }

  dispose(scene: THREE.Object3D): void {
    if (this.rig === null) return
    disposeLightingRig(scene, this.rig)
    this.rig = null
    this.skyAttachmentReady = null
  }
}
