import * as THREE from 'three'

import {
  DEFAULT_DRAFTING_BACKDROP,
  MAX_SHADOW_TEXEL_MM,
  preToneMapBackdropFor,
  shadowFitBounds,
  type Bounds3,
  type EnvironmentLighting,
} from '../../core'
import { groundExtent } from '../scene/ground-plane'

import type { LightingProvider } from './lighting-provider'
import {
  buildLightingRig,
  disposeLightingRig,
  asScene,
  fitSunShadowToDirection,
  setLightingColor,
  setSunIntensity,
  SHADOW_MAP_SIZE,
  type LightingRig,
  type ShadowOptions,
} from './lighting-rig'
import { attachSkyAmbient, attachSkyEnvironment, updateSkyEnvironment } from './sky-environment'

const UNREAD_CHANNEL = -1

/**
 * Parses a backdrop color value, falling back to the default paper when the parser cannot read it.
 * The parser leaves the color unchanged when it cannot read a value (it warns for most such
 * values, not all), so a negative channel sentinel tells an unread value from a read one.
 */
function backdropColorOrDefault(value: string): THREE.Color {
  const parsed = new THREE.Color(UNREAD_CHANNEL, UNREAD_CHANNEL, UNREAD_CHANNEL).setStyle(value)
  return parsed.r === UNREAD_CHANNEL ? new THREE.Color(DEFAULT_DRAFTING_BACKDROP) : parsed
}

/**
 * The largest radius the sun's shadow frustum may fit for a shadow map of `shadowMapSize` texels,
 * set by the coarsest shadow texel allowed.
 */
function maxShadowFitRadiusMm(shadowMapSize: number): number {
  return (MAX_SHADOW_TEXEL_MM * shadowMapSize) / 2
}

/**
 * What a view style asks of the solar provider: whether it draws the sky, whether its sun casts a
 * shadow, and the side of that shadow's square map. A casting sun must name its map size; a sun
 * that casts none may omit it, and the full level's size then sizes its shadow fit. A `backdrop`
 * color becomes the scene background where there is no sky; with a sky it is ignored. The 3D
 * library reads the backdrop: `#rgb`, `#rrggbb`, comma-separated `rgb()` and `hsl()` (and their
 * `a` forms), and CSS named colors. Other forms (`oklch()`, `color-mix()`, `#rrggbbaa`,
 * space-separated `rgb()`, `transparent`) are unreadable; the backdrop then falls back to the
 * default paper, `DEFAULT_DRAFTING_BACKDROP`.
 */
export type SolarLightingOptions = { readonly sky: boolean; readonly backdrop?: string } & (
  | { readonly castShadow: false; readonly shadowMapSize?: number }
  | { readonly castShadow: true; readonly shadowMapSize: number }
)

/**
 * Solar-aware lighting under the LightingProvider contract: `apply` builds the sun rig plus the
 * environment map (the sky's ambient in daylight, the neutral dome in drafting), and, when the
 * options ask for it, the visible sky; `update` re-aims and
 * re-tints it from a computed EnvironmentLighting so the light follows the site, date, and time,
 * or the fixed drafting light. The sun's intensity is the environment `sunLevel`, which carries
 * the fade along the light's path (0 at and below the horizon), so night scenes stay lit by the
 * sky's environment map.
 */
export class SolarLightingProvider implements LightingProvider {
  private rig: LightingRig | null = null
  private skyAttachmentReady: Promise<void> | null = null
  /** The scene background `apply` replaced with the backdrop; `undefined` when none was shown. */
  private backgroundBeforeBackdrop: THREE.Scene['background'] | undefined = undefined
  private readonly shadow: ShadowOptions

  constructor(private readonly options: SolarLightingOptions) {
    this.shadow = {
      castShadow: options.castShadow,
      shadowMapSize: options.shadowMapSize ?? SHADOW_MAP_SIZE,
    }
  }

  apply(scene: THREE.Object3D): void {
    // The sun starts dark: `update` sets its level from the environment lighting, and both run in
    // layout effects of one React commit, so no frame renders between them.
    this.rig = buildLightingRig(scene, 0, this.shadow)
    // The visible sky loads off the startup path, so `apply` stores its attach promise rather
    // than awaiting it, which keeps `apply` synchronous. Without the sky only the environment map
    // attaches, synchronously, and no promise is stored. `dispose` clears the stored promise,
    // which abandons the attach if it is still in flight. attachSkyEnvironment never rejects: a
    // failed chunk load (e.g. after a redeploy) is caught and warned about inside it, so callers
    // that skip `whenReady` discard nothing but a resolved promise.
    if (this.options.sky) {
      this.skyAttachmentReady = attachSkyEnvironment(scene, this.rig)
    } else {
      attachSkyAmbient(scene, this.rig)
      this.showBackdrop(scene)
    }
  }

  private showBackdrop(scene: THREE.Object3D): void {
    const { backdrop } = this.options
    const renderScene = asScene(scene)
    if (backdrop === undefined || renderScene === undefined) return
    this.backgroundBeforeBackdrop = renderScene.background
    const display = backdropColorOrDefault(backdrop).getRGB(
      { r: 0, g: 0, b: 0 },
      THREE.SRGBColorSpace,
    )
    renderScene.background = new THREE.Color(...preToneMapBackdropFor(display))
  }

  private hideBackdrop(scene: THREE.Object3D): void {
    const renderScene = asScene(scene)
    if (this.backgroundBeforeBackdrop === undefined || renderScene === undefined) return
    renderScene.background = this.backgroundBeforeBackdrop
    this.backgroundBeforeBackdrop = undefined
  }

  /**
   * Resolves once the lazily loaded visible sky has attached to the scene, or immediately
   * if the options leave the sky off, `apply` has not run yet, or the provider has since been
   * disposed.
   */
  whenReady(): Promise<void> {
    return this.skyAttachmentReady ?? Promise.resolve()
  }

  /**
   * Re-tints the sun, re-aims the sun and refits its shadow frustum to the casters
   * and their shadow on the ground when the scene has bounds (a null bounds skips the refit
   * per the LightingProvider contract), and sets the sun's intensity to the environment
   * `sunLevel`.
   */
  update(scene: THREE.Object3D, lighting: EnvironmentLighting, bounds: Bounds3 | null): void {
    const rig = this.rig
    if (rig === null) return
    setLightingColor(scene, lighting.sunColor)
    if (bounds !== null) this.fitSunShadowToCastersAndGround(scene, lighting, bounds)
    setSunIntensity(scene, lighting.sunLevel)
    updateSkyEnvironment(rig, lighting)
  }

  /** Fits the sun's shadow frustum to the casters and the stretch of ground their shadow reaches. */
  private fitSunShadowToCastersAndGround(
    scene: THREE.Object3D,
    lighting: EnvironmentLighting,
    bounds: Bounds3,
  ): void {
    const fit = shadowFitBounds({
      casters: bounds,
      ground: groundExtent(scene),
      sunDirection: lighting.sunDirection,
      maxRadius: maxShadowFitRadiusMm(this.shadow.shadowMapSize),
    })
    fitSunShadowToDirection(scene, lighting.sunDirection, fit)
  }

  dispose(scene: THREE.Object3D): void {
    if (this.rig === null) return
    this.hideBackdrop(scene)
    disposeLightingRig(scene, this.rig)
    this.rig = null
    this.skyAttachmentReady = null
  }
}
