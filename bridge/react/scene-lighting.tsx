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
  type EnvironmentLighting,
  type ViewStyle,
  type ObservationInstant,
  type PlanDirection,
  type QualitySettings,
  type Site,
} from '../../core'
import {
  applyToneMappingOperator,
  SolarLightingProvider,
  type LightingProvider,
} from '../../engine'
import { viewStyleFor } from './environment-session-context'
import { useRequestFrame } from './use-request-frame'

interface SceneLightingProps {
  bounds: Bounds3 | null
  // The quality settings the lighting renders with, chosen by the view that mounts it.
  qualitySettings: QualitySettings
  // The environment props admit undefined (not just absent) so callers can forward
  // optional overrides under exactOptionalPropertyTypes; the defaults (realistic off, the
  // fixed observation instant, a clear sky, no color check) apply either way. A missing site
  // is not a default but a state: the sun is then computed for the sample site, turned so
  // that the front faces due south.
  realistic?: boolean | undefined
  site: Site | undefined
  // The direction the building's front faces; the sample site's implied north follows it.
  front: PlanDirection
  observedAt?: ObservationInstant | undefined
  cloudCover?: number | undefined
  colorCheck?: boolean | undefined
  // The drafting style's background color, a value resolved from the theme by the editor.
  backdrop?: string | undefined
  // Invoked once the applied provider's asynchronous lighting resources (the solar
  // provider's lazily loaded visible sky) have finished attaching; providers without
  // async resources settle immediately. The render harness draws its static frame on
  // this signal so the captured baseline includes the sky; the live view holds its
  // first counted frame on it.
  onReady?: (() => void) | undefined
}

interface DaylightLightingInput {
  site: Site | undefined
  front: PlanDirection
  observedAt: ObservationInstant
  cloudCover: number
  colorCheck: boolean
}

/**
 * The daylight style's environment lighting, computed from the site, the observation instant,
 * and the cloud cover, and neutralized to the color-check reference white when the color check
 * is on. The sun is computed for the daylight site, which is the stored site where it has a
 * location and the sample site where it has none, so it is defined for every site.
 */
function useDaylightLighting({
  site,
  front,
  observedAt,
  cloudCover,
  colorCheck,
}: DaylightLightingInput): EnvironmentLighting {
  const { latLong, northBearing, utcOffsetMinutes } = useMemo(
    () => daylightSiteFor(site, front, observedAt.date),
    [site, front, observedAt.date],
  )
  return useMemo(() => {
    const lighting = computeEnvironmentLighting({
      latLong,
      northBearing,
      utcOffsetMinutes,
      observedAt,
      cloudCover,
    })
    return colorCheck ? colorCheckLighting(lighting) : lighting
  }, [latLong, northBearing, utcOffsetMinutes, observedAt, cloudCover, colorCheck])
}

/**
 * Hands the provider the lighting of the current style. Drafting's fixed light depends only on
 * the building's front, so its identity holds while the instant, the weather, or the color
 * check change, and none of them re-runs the update.
 */
function useLightingUpdate(
  provider: LightingProvider,
  lighting: EnvironmentLighting,
  bounds: Bounds3 | null,
) {
  const scene = useThree((state) => state.scene)
  const requestFrame = useRequestFrame()
  useLayoutEffect(() => {
    provider.update(scene, lighting, bounds)
    requestFrame()
  }, [provider, scene, lighting, bounds, requestFrame])
}

// Settles the optional readiness callback from the provider once its asynchronous
// resources (the solar provider's lazily loaded sky) finish attaching; a provider with
// none reports ready in a microtask. Declared after the caller's apply effect, so the
// readiness it reports is the applied provider's. A provider swap or unmount cancels
// the stale callback: readiness from a disposed provider must not mark the new one.
// Settled, not succeeded, is the contract: a rejected readiness still reports ready,
// so a consumer gating work on the callback (the harness frame) is never left waiting.
// The settled sky also asks for a frame, so an idle live view draws it, whether or not a
// consumer waits on the callback.
function useLightingReadiness(provider: LightingProvider, onReady: (() => void) | undefined) {
  const requestFrame = useRequestFrame()
  useLayoutEffect(() => {
    let cancelled = false
    void (provider.whenReady?.() ?? Promise.resolve())
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return
        requestFrame()
        onReady?.()
      })
    return () => {
      cancelled = true
    }
  }, [provider, onReady, requestFrame])
}

// The one runtime owner of the visible tone-mapping operator. It follows the view style,
// which is what the render actually shows; the color check overrides both with Neutral
// (ADR-0142). The 3D library writes its own operator once while it configures the canvas;
// this layout effect runs after, because the library renders the canvas children only once
// configure resolves (see SceneRendererCanvas). The library canvas passes `flat`, so the
// library's own write is the identity and never the visible operator.
function useToneMapping(style: ViewStyle, colorCheck: boolean) {
  const renderer = useThree((state) => state.gl)
  const requestFrame = useRequestFrame()
  useLayoutEffect(() => {
    applyToneMappingOperator(renderer, toneMappingOperatorFor(style, colorCheck))
    requestFrame()
  }, [renderer, style, colorCheck, requestFrame])
}

/** The daylight style's provider options: the visible sky and the sun's shadow at the quality's size. */
function daylightProviderOptions(shadowMapSize: number) {
  return { sky: true, castShadow: true, shadowMapSize }
}

/** The drafting style's provider options: no visible sky and a sun that casts no shadow. */
const DRAFTING_PROVIDER_OPTIONS = { sky: false, castShadow: false } as const

function draftingProviderOptions(backdrop: string | undefined) {
  return backdrop === undefined
    ? DRAFTING_PROVIDER_OPTIONS
    : { ...DRAFTING_PROVIDER_OPTIONS, backdrop }
}

/**
 * View-layer glue: applies the engine lighting rig to the persistent render scene once
 * per provider, then keeps it current without rebuilding geometry. Both styles run the solar
 * provider, each with its own options, and a style switch swaps the provider (dispose + apply,
 * keyed on the provider instance). The daylight style drives its sun from the site and
 * observation instant; the drafting style lights it with the fixed drafting light. The
 * lights live on the render scene rather than on the keyed geometry group, so a rebuild does
 * not discard them and a lighting change does not rebuild the geometry.
 * Reports the provider's readiness through the optional onReady callback (the harness
 * gates its captured frame on it). Unit-tested in scene-lighting.test.tsx.
 */
export function SceneLighting({
  bounds,
  qualitySettings,
  realistic = false,
  site,
  front,
  observedAt = openingInstant({ site }),
  cloudCover = DEFAULT_CLOUD_COVER,
  colorCheck = false,
  backdrop,
  onReady,
}: SceneLightingProps) {
  const scene = useThree((state) => state.scene)
  // The daylight style needs no site location, because the sun then falls back to the sample
  // site.
  const style = viewStyleFor(realistic)
  const solar = style === 'daylight'
  const draftingBackdrop = solar ? undefined : backdrop
  const { shadowMapSize } = qualitySettings
  const provider = useMemo<LightingProvider>(
    () =>
      new SolarLightingProvider(
        solar ? daylightProviderOptions(shadowMapSize) : draftingProviderOptions(draftingBackdrop),
      ),
    [solar, shadowMapSize, draftingBackdrop],
  )

  const requestFrame = useRequestFrame()
  useLayoutEffect(() => {
    provider.apply(scene)
    requestFrame()
    return () => provider.dispose(scene)
  }, [provider, scene, requestFrame])

  useLightingReadiness(provider, onReady)

  useToneMapping(style, colorCheck)

  const daylight = useDaylightLighting({ site, front, observedAt, cloudCover, colorCheck })
  const drafting = useMemo(() => draftingLighting(front), [front])
  useLightingUpdate(provider, solar ? daylight : drafting, bounds)

  return null
}
