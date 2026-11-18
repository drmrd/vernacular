import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import type { DistanceFadeRule, Floor, Vector3 } from '../../core'
import { centeredEllFloor, flushEllFloor } from '../../core/scene/wall-runs-test-fixtures'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildScene } from './build-scene'
import { isFadedForPicking } from './faded-for-picking'
import {
  createDistanceFadeReadout,
  readNearWallDistanceFade,
  updateNearWallTransparencyByDistance,
  type DistanceFadeInputs,
} from './near-wall-distance-fade'
import { updateNearWallTransparency, type NearWallTarget } from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import { FADED_OPACITY, sceneGraphOf } from './near-wall-transparency-test-support'
import { WALL_SPAN_KEY, type WallSpan } from './wall-span'

// The flush-ell floor: a 10000 x 4000 block whose long south wall (plan y = 0, world z = 0)
// has an exterior run from 4000 to 10000, with the ell's south wall (world z = 3000) in front
// of the rest. A camera at world z = 8000 faces both: about 7.9 m from the long run and about
// 5.8 m from the ell's south wall. It does not face the north wall, about 12 m away.
const CAMERA: Vector3 = { x: 7000, y: 1200, z: 8000 }

function scene(floor: Floor): { root: THREE.Group; targets: NearWallTarget[] } {
  const graph = sceneGraphOf(floor)
  const root = buildScene(graph, new NeutralMaterialProvider())
  return { root, targets: enrollNearWallTargets(root, graph) }
}

function rule(overrides: Partial<DistanceFadeRule>): DistanceFadeRule {
  return {
    measure: 'run',
    scale: 'absolute',
    shape: { kind: 'threshold', at: 6 },
    combination: 'distance',
    ...overrides,
  }
}

function inputs(fadeRule: DistanceFadeRule, root: THREE.Object3D): DistanceFadeInputs {
  const box = new THREE.Box3().setFromObject(root)
  return {
    rule: fadeRule,
    camera: CAMERA,
    building: { min: box.min.clone(), max: box.max.clone() },
    orbitTarget: box.getCenter(new THREE.Vector3()),
  }
}

/** The wall mesh of `entityId` whose recorded span starts at `fromMm` (any mesh when absent). */
function wallMesh(root: THREE.Object3D, entityId: string, fromMm?: number): THREE.Mesh {
  let found: THREE.Mesh | undefined
  root.traverse((object) => {
    const span = object.userData[WALL_SPAN_KEY] as WallSpan | undefined
    const spanMatches = fromMm === undefined || span?.fromMm === fromMm
    if (object instanceof THREE.Mesh && object.userData.entityId === entityId && spanMatches) {
      found ??= object
    }
  })
  if (found === undefined) throw new Error(`no mesh for ${entityId}`)
  return found
}

function firstMaterial(mesh: THREE.Mesh): THREE.Material {
  return (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material
}

function opacityOf(mesh: THREE.Mesh): number {
  return firstMaterial(mesh).opacity
}

function allOpacities(root: THREE.Object3D): number[] {
  const opacities: number[] = []
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const materials = Array.isArray(object.material) ? object.material : [object.material]
      opacities.push(...materials.map((material: THREE.Material) => material.opacity))
    }
  })
  return opacities
}

describe('the fade by distance applied to a built scene', () => {
  it('with direction only, draws exactly what today rule draws', () => {
    const today = scene(flushEllFloor())
    updateNearWallTransparency(today.targets, CAMERA)
    const tryOut = scene(flushEllFloor())
    const direction = rule({ combination: 'direction' })
    updateNearWallTransparencyByDistance(tryOut.targets, inputs(direction, tryOut.root))
    expect(allOpacities(tryOut.root)).toEqual(allOpacities(today.root))
  })

  it('with distance only and a 6 m threshold, fades the near run and leaves the far one solid', () => {
    const { root, targets } = scene(flushEllFloor())
    updateNearWallTransparencyByDistance(targets, inputs(rule({}), root))
    expect(opacityOf(wallMesh(root, 'wall:ell-south'))).toBe(FADED_OPACITY)
    expect(opacityOf(wallMesh(root, 'wall:long-south', 4000))).toBe(1)
    expect(opacityOf(wallMesh(root, 'wall:north'))).toBe(1)
  })

  it('with distance only and a far threshold, fades a run that does not face the camera', () => {
    const { root, targets } = scene(flushEllFloor())
    const far = rule({ shape: { kind: 'threshold', at: 20 } })
    updateNearWallTransparencyByDistance(targets, inputs(far, root))
    expect(opacityOf(wallMesh(root, 'wall:north'))).toBe(FADED_OPACITY)
  })

  it('with direction and distance, fades only the near runs that face the camera', () => {
    const { root, targets } = scene(flushEllFloor())
    const both = rule({
      combination: 'direction-and-distance',
      shape: { kind: 'threshold', at: 20 },
    })
    updateNearWallTransparencyByDistance(targets, inputs(both, root))
    expect(opacityOf(wallMesh(root, 'wall:long-south', 4000))).toBe(FADED_OPACITY)
    expect(opacityOf(wallMesh(root, 'wall:north'))).toBe(1)
  })

  it('with a smooth range, gives a run and its window one opacity between solid and faded', () => {
    // The centered-ell floor's side window sits on the long south wall's first run (0 to 3000).
    const { root, targets } = scene(centeredEllFloor())
    const range = rule({ shape: { kind: 'range', near: 4, far: 12 } })
    updateNearWallTransparencyByDistance(targets, inputs(range, root))
    const runMaterial = firstMaterial(wallMesh(root, 'wall:long-south', 0))
    const run = targets.find((target) =>
      target.materials.some((record) => record.material === runMaterial),
    )
    // The run carries its wall meshes and the window's meshes, all faded together.
    expect(run?.materials.length).toBeGreaterThan(2)
    // Each material goes the same share of the way from its own solid opacity to the faded
    // one (glass starts below 1), so the run and its window read as one.
    const amounts = (run?.materials ?? []).map(
      (record) =>
        (record.baseline.opacity - record.material.opacity) /
        (record.baseline.opacity - FADED_OPACITY),
    )
    const [first] = amounts
    for (const amount of amounts) expect(amount).toBeCloseTo(first ?? Number.NaN)
    expect(first).toBeGreaterThan(0)
    expect(first).toBeLessThan(1)
  })

  it('lets a click through a run from half faded on, and not before', () => {
    const { root, targets } = scene(flushEllFloor())
    // The long run is about 7.94 m away: amount (12 - 7.94) / 8, just above one half.
    updateNearWallTransparencyByDistance(
      targets,
      inputs(rule({ shape: { kind: 'range', near: 4, far: 12 } }), root),
    )
    const longRun = wallMesh(root, 'wall:long-south', 4000)
    expect(opacityOf(longRun)).toBeLessThan(0.55)
    expect(isFadedForPicking(longRun)).toBe(true)
    // With the range pushed out, the same run is about a third faded: drawn see-through, but solid for a click.
    updateNearWallTransparencyByDistance(
      targets,
      inputs(rule({ shape: { kind: 'range', near: 1, far: 12 } }), root),
    )
    expect(opacityOf(longRun)).toBeLessThan(1)
    expect(opacityOf(longRun)).toBeGreaterThan(0.55)
    expect(isFadedForPicking(longRun)).toBe(false)
  })

  it('reads back the distances and what the materials show', () => {
    const { root, targets } = scene(flushEllFloor())
    const fadeInputs = inputs(rule({}), root)
    updateNearWallTransparencyByDistance(targets, fadeInputs)
    const readout = createDistanceFadeReadout()
    readNearWallDistanceFade(targets, fadeInputs, readout)
    expect(readout.runCount).toBeGreaterThan(4)
    expect(readout.fadedRunCount).toBeGreaterThan(0)
    expect(readout.clickThroughRunCount).toBe(readout.fadedRunCount)
    // The ell's south wall, about 5.8 m from the camera, is the nearest run.
    expect(readout.nearestRunDistanceMm).toBeGreaterThan(5600)
    expect(readout.nearestRunDistanceMm).toBeLessThan(5900)
    expect(readout.distanceMm).toBe(readout.nearestRunDistanceMm)
    expect(readout.nearestRunOpacity).toBe(FADED_OPACITY)
    readNearWallDistanceFade(
      targets,
      { ...fadeInputs, rule: rule({ measure: 'orbit-target' }) },
      readout,
    )
    expect(readout.distanceMm).toBeGreaterThan(readout.nearestRunDistanceMm)
  })
})
