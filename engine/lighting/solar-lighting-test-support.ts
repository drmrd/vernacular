import * as THREE from 'three'
import { NEUTRAL_DOME_SPHERICAL_HARMONICS, type EnvironmentLighting } from '../../core'

export const RELATIVE_PRECISION = 6
export const SMALLER_SHADOW_MAP_SIZE = 1024

// Fabricated environments: a deliberately loud warm sun under a cool sky. The
// solar math that would produce real values is core-tested; here we only care
// that the rig faithfully applies whatever environment it is handed.
const fabricatedCloudCover = 0.3
export const overheadSunLighting: EnvironmentLighting = {
  sunDirection: { x: 0, y: 1, z: 0 },
  sunColor: { r: 1, g: 0.5, b: 0.25 },
  skyColor: { r: 0.2, g: 0.4, b: 0.9 },
  sunLevel: 1,
  cloudCover: fabricatedCloudCover,
  skyAmbient: NEUTRAL_DOME_SPHERICAL_HARMONICS,
}

// The winter-afternoon sun (2026-12-21 at 16:00 at 40 N, 75 W), supplied as the direction of
// `EnvironmentLighting`. The sun is normalized here so expected fits are computed from exactly the
// direction the provider receives.
const WINTER_AFTERNOON_SUN_X = -0.798
const WINTER_AFTERNOON_SUN_Y = 0.0911
const WINTER_AFTERNOON_SUN_Z = 0.5957
const winterAfternoonSun = new THREE.Vector3(
  WINTER_AFTERNOON_SUN_X,
  WINTER_AFTERNOON_SUN_Y,
  WINTER_AFTERNOON_SUN_Z,
).normalize()
export const winterAfternoonLighting: EnvironmentLighting = {
  ...overheadSunLighting,
  sunDirection: { x: winterAfternoonSun.x, y: winterAfternoonSun.y, z: winterAfternoonSun.z },
}

export const findSun = (scene: THREE.Object3D): THREE.DirectionalLight =>
  scene.children.find((child) => child instanceof THREE.DirectionalLight) as THREE.DirectionalLight
