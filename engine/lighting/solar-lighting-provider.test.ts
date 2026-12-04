import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { SkyMesh } from 'three/examples/jsm/objects/SkyMesh.js'
import {
  MAX_SHADOW_TEXEL_MM,
  draftingLighting,
  NEUTRAL_DOME_SPHERICAL_HARMONICS,
  boundsRadius as halfDiagonal,
  shadowFitBounds,
  type Bounds3,
  type EnvironmentLighting,
} from '../../core'
import { addGroundPlane, groundExtent } from '../scene/ground-plane'
import { SolarLightingProvider } from './solar-lighting-provider'
import { SHADOW_MAP_SIZE } from './lighting-rig'

// Fabricated environments: a deliberately loud warm sun under a cool sky. The
// solar math that would produce real values is core-tested; here we only care
// that the rig faithfully applies whatever environment it is handed.
const fabricatedCloudCover = 0.3
const overheadSunLighting: EnvironmentLighting = {
  sunDirection: { x: 0, y: 1, z: 0 },
  sunColor: { r: 1, g: 0.5, b: 0.25 },
  skyColor: { r: 0.2, g: 0.4, b: 0.9 },
  sunLevel: 1,
  cloudCover: fabricatedCloudCover,
  skyAmbient: NEUTRAL_DOME_SPHERICAL_HARMONICS,
}
const duskSunLighting: EnvironmentLighting = { ...overheadSunLighting, sunLevel: 0.5 }
const sunDownLighting: EnvironmentLighting = { ...overheadSunLighting, sunLevel: 0 }

// A sky-lit environment with an off-axis sun and a uniform dome at a distinctive level.
// A uniform dome is pure band 0, so it reconstructs to exactly that level in every
// direction: the environment map's texels can then be asserted exactly, with no
// order-2 ringing and no dependence on which texel is read.
const skyLitSunDirection = { x: 0.3, y: 0.8, z: -0.5 }
const DISTINCT_DOME_RADIANCE = 7
const distinctSkyAmbient: readonly number[] = NEUTRAL_DOME_SPHERICAL_HARMONICS.map(
  (coefficient) => coefficient * DISTINCT_DOME_RADIANCE,
)
const skyLitLighting: EnvironmentLighting = {
  ...overheadSunLighting,
  sunDirection: skyLitSunDirection,
  skyAmbient: distinctSkyAmbient,
}

const FULL_OPTIONS = { sky: true, castShadow: true, shadowMapSize: 2048 }
const SMALLER_SHADOW_MAP_SIZE = 1024
const SKY_ADDON_PATH = 'three/examples/jsm/objects/SkyMesh.js'

const bounds: Bounds3 = { min: { x: 0, y: 0, z: 0 }, max: { x: 4000, y: 2600, z: 3000 } }
const boundsRadius = Math.hypot(4000, 2600, 3000) / 2

// The shell's caster bounds and the winter-afternoon sun (2026-12-21 at 16:00 at 40 N, 75 W) of the
// daylight plan, supplied as the direction of `EnvironmentLighting`. The sun is normalized here so
// the expected fit is computed from exactly the direction the provider receives.
const shellCasters: Bounds3 = { min: { x: 0, y: 0, z: -3000 }, max: { x: 4000, y: 2600, z: 0 } }
const winterAfternoonSun = new THREE.Vector3(-0.798, 0.0911, 0.5957).normalize()
const winterAfternoonLighting: EnvironmentLighting = {
  ...overheadSunLighting,
  sunDirection: { x: winterAfternoonSun.x, y: winterAfternoonSun.y, z: winterAfternoonSun.z },
}
const RELATIVE_PRECISION = 6

/** A scene holding a building over the shell's footprint, with a ground plane when asked for. */
const shellScene = (withGround: boolean): THREE.Scene => {
  const scene = new THREE.Scene()
  const shell = new THREE.Mesh(new THREE.BoxGeometry(4000, 2600, 3000))
  shell.position.set(2000, 1300, -1500)
  scene.add(shell)
  if (withGround) addGroundPlane(scene)
  return scene
}

const findSun = (scene: THREE.Object3D): THREE.DirectionalLight =>
  scene.children.find((child) => child instanceof THREE.DirectionalLight) as THREE.DirectionalLight

const findSky = (scene: THREE.Object3D): THREE.HemisphereLight =>
  scene.children.find((child) => child instanceof THREE.HemisphereLight) as THREE.HemisphereLight

const findSkyMesh = (scene: THREE.Object3D): SkyMesh | undefined =>
  scene.children.find((child): child is SkyMesh => child instanceof SkyMesh)

const findProbe = (scene: THREE.Object3D): THREE.LightProbe | undefined =>
  scene.children.find((child): child is THREE.LightProbe => child instanceof THREE.LightProbe)

/** The first texel of the scene's environment map, in linear radiance. */
const firstEnvironmentTexel = (scene: THREE.Scene): number => {
  const texture = scene.environment as THREE.DataTexture | null
  if (texture === null) return 0
  return THREE.DataUtils.fromHalfFloat((texture.image.data as Uint16Array)[0]!)
}

describe('SolarLightingProvider', () => {
  it('adds a shadow-casting directional sun and a hemisphere sky to the scene', () => {
    const scene = new THREE.Scene()

    new SolarLightingProvider(FULL_OPTIONS).apply(scene)

    const directional = scene.children.filter((child) => child instanceof THREE.DirectionalLight)
    const hemisphere = scene.children.filter((child) => child instanceof THREE.HemisphereLight)
    expect(directional).toHaveLength(1)
    expect(hemisphere).toHaveLength(1)
    expect((directional[0] as THREE.DirectionalLight).castShadow).toBe(true)
  })

  it('leaves the sun dark after apply until the first update sets the sun level', () => {
    const scene = new THREE.Scene()

    new SolarLightingProvider(FULL_OPTIONS).apply(scene)

    expect(findSun(scene).intensity).toBe(0)
  })

  it('lights the scene from a visible sky mesh and an environment map, zeroing the fill', async () => {
    const scene = new THREE.Scene()

    new SolarLightingProvider(FULL_OPTIONS).apply(scene)

    // Realistic mode is lit by its own visible sky: the sky mesh is the far-field
    // background and the environment map carries the diffuse ambient AND the specular
    // reflection, so the flat hemisphere fill is zeroed and no light probe is added
    // (running any two of them would double-count the sky ambient; ADR-0161).
    // The environment and the zeroed fill land synchronously; the visible sky mesh loads
    // lazily off the startup path (dynamic import), so poll for it to appear.
    expect(scene.environment).toBeInstanceOf(THREE.DataTexture)
    expect(findProbe(scene)).toBeUndefined()
    expect(findSky(scene).intensity).toBe(0)
    await vi.waitFor(() => {
      expect(findSkyMesh(scene)?.isSkyMesh).toBe(true)
    })
  })

  it('aims the sun along the environment direction and applies the sun and sky colors', () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)

    provider.update(scene, overheadSunLighting, bounds)

    const sun = findSun(scene)
    const sky = findSky(scene)
    const precision = 5
    // An overhead direction places the sun straight above the bounds center,
    // at the shadow-fit distance of three radii.
    expect(sun.position.x).toBeCloseTo(2000, precision)
    expect(sun.position.y).toBeCloseTo(1300 + boundsRadius * 3, precision)
    expect(sun.position.z).toBeCloseTo(1500, precision)
    expect(sun.color.r).toBeCloseTo(1, precision)
    expect(sun.color.g).toBeCloseTo(0.5, precision)
    expect(sun.color.b).toBeCloseTo(0.25, precision)
    expect(sky.color.r).toBeCloseTo(0.2, precision)
    expect(sky.color.g).toBeCloseTo(0.4, precision)
    expect(sky.color.b).toBeCloseTo(0.9, precision)
    expect(sun.intensity).toBeCloseTo(overheadSunLighting.sunLevel, precision)
  })

  it('sets the sun intensity to the environment sun level with no engine factor', () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)

    provider.update(scene, duskSunLighting, bounds)

    const precision = 5
    expect(findSun(scene).intensity).toBeCloseTo(duskSunLighting.sunLevel, precision)
  })

  it("aims the sky's sun position at the environment sun direction", async () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)
    // The sky mesh loads lazily; wait for it before driving it from an update.
    await vi.waitFor(() => expect(findSkyMesh(scene)).toBeDefined())

    provider.update(scene, skyLitLighting, bounds)

    const precision = 5
    const sunPosition = findSkyMesh(scene)?.sunPosition.value
    expect(sunPosition?.x).toBeCloseTo(skyLitSunDirection.x, precision)
    expect(sunPosition?.y).toBeCloseTo(skyLitSunDirection.y, precision)
    expect(sunPosition?.z).toBeCloseTo(skyLitSunDirection.z, precision)
  })

  it("reconstructs the environment's sky-ambient harmonics into the scene environment map", () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)

    provider.update(scene, skyLitLighting, bounds)

    // The provider's own lighting reaches the map: a uniform dome at this level
    // reconstructs to exactly that radiance everywhere. Which texel holds which
    // direction is pinned in the environment map's own tests, not here.
    const precision = 2
    expect(firstEnvironmentTexel(scene)).toBeCloseTo(DISTINCT_DOME_RADIANCE, precision)
  })

  it('dims the direct sun to near zero when the sun is down, keeping the sky ambient lit', () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)

    provider.update(scene, sunDownLighting, bounds)

    // At night or in twilight the direct sun contributes nothing, but the sky's
    // environment map still carries the diffuse ambient so the scene does not go black
    // (it replaces the light probe, which replaced the hemisphere fill, as the ambient
    // source in realistic mode).
    expect(findSun(scene).intensity).toBeLessThan(0.01)
    expect(firstEnvironmentTexel(scene)).toBeGreaterThan(0)
  })

  it('applies colors but leaves the sun unmoved when the scene bounds are null', () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)
    const sun = findSun(scene)
    const positionBefore = sun.position.clone()

    expect(() => provider.update(scene, overheadSunLighting, null)).not.toThrow()

    expect(sun.position.equals(positionBefore)).toBe(true)
    const precision = 5
    expect(sun.color.r).toBeCloseTo(1, precision)
    expect(sun.color.g).toBeCloseTo(0.5, precision)
    expect(sun.color.b).toBeCloseTo(0.25, precision)
    expect(findSky(scene).color.b).toBeCloseTo(0.9, precision)
  })

  it('leaves no sky, environment, or lights in the scene after dispose', async () => {
    // Guards the whole provider swap: flipping to schematic mode must not leave the
    // previous mode's image-based lighting on the scene.
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)
    // Let the lazily loaded sky finish attaching, then confirm dispose clears it too.
    await vi.waitFor(() => expect(findSkyMesh(scene)).toBeDefined())

    provider.dispose(scene)

    expect(findSkyMesh(scene)).toBeUndefined()
    expect(findProbe(scene)).toBeUndefined()
    expect(scene.environment).toBeNull()
    expect(scene.children.filter((child) => child instanceof THREE.Light)).toHaveLength(0)
  })

  it('tolerates an update before apply on an empty scene without throwing', () => {
    const scene = new THREE.Scene()

    expect(() =>
      new SolarLightingProvider(FULL_OPTIONS).update(scene, overheadSunLighting, null),
    ).not.toThrow()
  })

  it('resolves whenReady only once the lazily loaded sky mesh has attached to the scene', async () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider(FULL_OPTIONS)

    provider.apply(scene)
    await provider.whenReady()

    // whenReady settles after the fire-and-forget sky-mesh attach completes, so the mesh
    // must already be in the scene with no need to poll for it.
    expect(findSkyMesh(scene)?.isSkyMesh).toBe(true)
  })
})

describe('SolarLightingProvider shadow frustum with a ground plane', () => {
  const fittedSun = (scene: THREE.Scene): THREE.DirectionalLight => {
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)
    provider.update(scene, winterAfternoonLighting, shellCasters)
    return findSun(scene)
  }

  it('covers the shell and its shadow on the ground, reaching past the shell alone', () => {
    const scene = shellScene(true)

    const sun = fittedSun(scene)

    const expectedRadius = halfDiagonal(
      shadowFitBounds({
        casters: shellCasters,
        ground: groundExtent(scene),
        sunDirection: winterAfternoonLighting.sunDirection,
        maxRadius: (MAX_SHADOW_TEXEL_MM * SHADOW_MAP_SIZE) / 2,
      }),
    )
    expect(sun.shadow.camera.right).toBeCloseTo(expectedRadius, RELATIVE_PRECISION)
    expect(sun.shadow.camera.right).toBeGreaterThan(halfDiagonal(shellCasters))
  })

  it('scales the normal bias with the fit and leaves the depth bias alone', () => {
    const sun = fittedSun(shellScene(true))

    const { right } = sun.shadow.camera
    expect(sun.shadow.normalBias).toBeCloseTo(
      (Math.SQRT2 / SHADOW_MAP_SIZE) * 2 * right,
      RELATIVE_PRECISION,
    )
    expect(sun.shadow.bias).toBeCloseTo(-Math.SQRT2 / SHADOW_MAP_SIZE, RELATIVE_PRECISION)
  })

  it('fits the shell alone when the scene has no ground plane', () => {
    const sun = fittedSun(shellScene(false))

    expect(sun.shadow.camera.right).toBeCloseTo(halfDiagonal(shellCasters), RELATIVE_PRECISION)
  })

  it('fits nothing when the scene bounds are null, even with a ground plane', () => {
    const scene = shellScene(true)
    const provider = new SolarLightingProvider(FULL_OPTIONS)
    provider.apply(scene)
    const camera = findSun(scene).shadow.camera
    const rightBefore = camera.right

    provider.update(scene, winterAfternoonLighting, null)

    expect(camera.right).toBe(rightBefore)
  })
})

describe('SolarLightingProvider options', () => {
  it('runs without a sky mesh or shadows, keeping the environment map and an instant whenReady', async () => {
    // A fresh module registry gives the provider a fresh, uncached sky loader; the mock factory
    // runs only if the sky module is actually imported.
    const skyModuleLoads = vi.fn()
    vi.resetModules()
    vi.doMock(SKY_ADDON_PATH, async () => {
      skyModuleLoads()
      return vi.importActual<object>(SKY_ADDON_PATH)
    })
    try {
      const fresh = await import('./solar-lighting-provider')
      const scene = new THREE.Scene()
      const provider = new fresh.SolarLightingProvider({
        sky: false,
        castShadow: false,
        shadowMapSize: 2048,
      })

      provider.apply(scene)
      provider.update(scene, draftingLighting({ x: 0, y: 1 }), bounds)
      await provider.whenReady()

      expect(
        scene.children.some((child) => (child as { isSkyMesh?: boolean }).isSkyMesh === true),
      ).toBe(false)
      expect(findSun(scene).castShadow).toBe(false)
      expect(scene.environment).toBeInstanceOf(THREE.DataTexture)
      expect(skyModuleLoads).not.toHaveBeenCalled()
    } finally {
      vi.doUnmock(SKY_ADDON_PATH)
      vi.resetModules()
    }
  })

  it('attaches the sky and sizes the sun shadow map from the options when both are on', async () => {
    const scene = new THREE.Scene()
    const provider = new SolarLightingProvider({
      sky: true,
      castShadow: true,
      shadowMapSize: SMALLER_SHADOW_MAP_SIZE,
    })

    provider.apply(scene)
    await provider.whenReady()

    expect(findSkyMesh(scene)?.isSkyMesh).toBe(true)
    const { mapSize } = findSun(scene).shadow
    expect([mapSize.x, mapSize.y]).toEqual([SMALLER_SHADOW_MAP_SIZE, SMALLER_SHADOW_MAP_SIZE])
  })
})
