import { useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo } from 'react'

import {
  colorCheckLighting,
  computeEnvironmentLighting,
  DEFAULT_CLOUD_COVER,
  daylightSiteFor,
  draftingLighting,
  openingInstant,
  toneMappingOperatorFor,
  type Bounds3,
  type ViewStyle,
  type ObservationInstant,
  type PlanDirection,
  type Site,
} from '../../core'
import {
  applyToneMappingOperator,
  SolarLightingProvider,
  type LightingProvider,
} from '../../engine'

interface SceneLightingProps {
  bounds: Bounds3 | null
  // The environment props admit undefined (not just absent) so callers can forward
  // optional overrides under exactOptionalPropertyTypes; the defaults (realistic off, the fixed observation instant, a clear sky, no color check) apply
  // either way. A missing site is not a default but a state: the sun is then computed
  // for the sample site, turned so that the front faces due south.
  realistic?: boolean | undefined
  site: Site | undefined
  // The direction the building's front faces; the sample site's implied north follows it.
  front: PlanDirection
  observedAt?: ObservationInstant | undefined
  cloudCover?: number | undefined
  colorCheck?: boolean | undefined
  // Invoked once the applied provider's asynchronous lighting resources (the solar
  // provider's lazily loaded visible sky) have finished attaching; providers without
  // async resources settle immediately. The render harness draws its static frame on
  // this signal so the captured baseline includes the sky; live views rely on the
  // frame loop instead and can omit it.
  onReady?: (() => void) | undefined
}

interface SolarLightingUpdateInput {
  provider: LightingProvider
  site: Site | undefined
  front: PlanDirection
  observedAt: ObservationInstant
  bounds: Bounds3 | null
  cloudCover: number
  colorCheck: boolean
  solar: boolean
}

/**
 * Drives the daylight style's rig from the site, the observation instant, and the
 * cloud cover: computes the environment lighting and hands it to the provider, neutralized
 * to the color-check reference white when the color check is on. The sun is computed for
 * the daylight site, which is the stored site where it has a location and the sample site
 * where it has none, so the update runs for every site. The drafting style skips it.
 */
function useSolarLightingUpdate({
  provider,
  site,
  front,
  observedAt,
  bounds,
  cloudCover,
  colorCheck,
  solar,
}: SolarLightingUpdateInput) {
  const scene = useThree((state) => state.scene)
  const { latLong, northBearing, utcOffsetMinutes } = useMemo(
    () => daylightSiteFor(site, front, observedAt.date),
    [site, front, observedAt.date],
  )
  useLayoutEffect(() => {
    if (!solar) return
    const lighting = computeEnvironmentLighting({
      latLong,
      northBearing,
      utcOffsetMinutes,
      observedAt,
      cloudCover,
    })
    provider.update(scene, colorCheck ? colorCheckLighting(lighting) : lighting, bounds)
  }, [
    provider,
    scene,
    latLong,
    northBearing,
    utcOffsetMinutes,
    observedAt,
    bounds,
    cloudCover,
    colorCheck,
    solar,
  ])
}

/**
 * Lights the drafting style's rig with the fixed drafting light from the building's front. It
 * depends on no site, instant, weather, or color check, so none of them re-run it.
 */
function useDraftingLightingUpdate(
  provider: LightingProvider,
  drafting: { front: PlanDirection; bounds: Bounds3 | null; solar: boolean },
) {
  const scene = useThree((state) => state.scene)
  const { front, bounds, solar } = drafting
  useLayoutEffect(() => {
    if (solar) return
    provider.update(scene, draftingLighting(front), bounds)
  }, [provider, scene, front, bounds, solar])
}

// Settles the optional readiness callback from the provider once its asynchronous
// resources (the solar provider's lazily loaded sky) finish attaching; a provider with
// none reports ready in a microtask. Declared after the caller's apply effect, so the
// readiness it reports is the applied provider's. A provider swap or unmount cancels
// the stale callback: readiness from a disposed provider must not mark the new one.
// Settled, not succeeded, is the contract: a rejected readiness still reports ready,
// so a consumer gating work on the callback (the harness frame) is never left waiting.
function useLightingReadiness(provider: LightingProvider, onReady: (() => void) | undefined) {
  useLayoutEffect(() => {
    if (onReady === undefined) return undefined
    let cancelled = false
    void (provider.whenReady?.() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        if (!cancelled) onReady()
      })
    return () => {
      cancelled = true
    }
  }, [provider, onReady])
}

// The one runtime owner of the visible tone-mapping operator. It follows the view style,
// which is what the render actually shows; the color check overrides both with Neutral
// (ADR-0142). The 3D library writes its own operator once while it configures the canvas;
// this layout effect runs after, because the library renders the canvas children only once
// configure resolves (see SceneRendererCanvas). The library canvas passes `flat`, so the
// library's own write is the identity and never the visible operator.
function useToneMapping(style: ViewStyle, colorCheck: boolean) {
  const renderer = useThree((state) => state.gl)
  useLayoutEffect(() => {
    applyToneMappingOperator(renderer, toneMappingOperatorFor(style, colorCheck))
  }, [renderer, style, colorCheck])
}

/** The daylight style's provider options: the visible sky and the sun's shadow at full quality. */
const DAYLIGHT_PROVIDER_OPTIONS = { sky: true, castShadow: true, shadowMapSize: 2048 } as const

/** The drafting style's provider options: no visible sky and a sun that casts no shadow. */
const DRAFTING_PROVIDER_OPTIONS = { sky: false, castShadow: false } as const

/**
 * View-layer glue: applies the engine lighting rig to the persistent render scene once
 * per provider, then keeps it current without rebuilding geometry. Both styles run the solar
 * provider, each with its own options, and a style switch swaps the provider (dispose + apply,
 * keyed on the provider instance). The daylight style drives its sun from the site and
 * observation instant; the drafting default lights it with the fixed drafting light. The lights live on the render
 * scene rather than on the keyed geometry group, so a rebuild does not discard them and
 * a lighting change does not rebuild the geometry.
 * Reports the provider's readiness through the optional onReady callback (the harness
 * gates its captured frame on it). Unit-tested in scene-lighting.test.tsx.
 */
export function SceneLighting({
  bounds,
  realistic = false,
  site,
  front,
  observedAt = openingInstant({ site }),
  cloudCover = DEFAULT_CLOUD_COVER,
  colorCheck = false,
  onReady,
}: SceneLightingProps) {
  const scene = useThree((state) => state.scene)
  // The daylight style needs no site location, because the sun then falls back to the sample
  // site.
  const style: ViewStyle = realistic ? 'daylight' : 'drafting'
  const solar = style === 'daylight'
  const provider = useMemo<LightingProvider>(
    () => new SolarLightingProvider(solar ? DAYLIGHT_PROVIDER_OPTIONS : DRAFTING_PROVIDER_OPTIONS),
    [solar],
  )

  useLayoutEffect(() => {
    provider.apply(scene)
    return () => provider.dispose(scene)
  }, [provider, scene])

  useLightingReadiness(provider, onReady)

  useToneMapping(style, colorCheck)

  useDraftingLightingUpdate(provider, { front, bounds, solar })

  useSolarLightingUpdate({
    provider,
    site,
    front,
    observedAt,
    bounds,
    cloudCover,
    colorCheck,
    solar,
  })

  return null
}
