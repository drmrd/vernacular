import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { exteriorWalls, planToWorld, type SceneGraph } from '../../core'
import { centeredEllFloor } from '../../core/scene/wall-runs-test-fixtures'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildScene } from './build-scene'
import { isFadedForPicking } from './faded-for-picking'
import { assembleFloorRoot, buildWallSubgroup } from './floor-subgroups'
import { updateNearWallTransparency, type NearWallTarget } from './near-wall-transparency'
import { enrollNearWallTargets } from './near-wall-transparency-enrollment'
import {
  FADED_OPACITY,
  roomWithDoorGraph,
  floorSceneGraph,
} from './near-wall-transparency-test-support'

const UPPER_FLOOR_ELEVATION = 3000

// The door room's bottom wall runs along world z = 0 from x = 0 to x = 4000, and the open air
// is at positive z. With this diagonal, a camera level with the wall stands z / 10000
// diagonals from its run.
const SCALE = { diagonal: 10000 }
const MIDDLE_X = 2000
const EYE_HEIGHT = 1200
const BEYOND_FAR = { x: MIDDLE_X, y: EYE_HEIGHT, z: 4000 }
const INSIDE_NEAR = { x: MIDDLE_X, y: EYE_HEIGHT, z: 1500 }
const CLOSE_INSIDE_THE_ROOM = { x: MIDDLE_X, y: EYE_HEIGHT, z: -500 }
// A 3-4-5 triangle with a long side of 2750 (0.275 diagonals): this far out from the wall
// line and this far above the top of the run. Halfway down the ramp.
const HALFWAY_OUT = 1650
const HALFWAY_ABOVE_TOP = 2200
const HALFWAY_OPACITY = 0.55
const OPACITY_DIGITS = 6

const materialsOf = (mesh: THREE.Mesh): THREE.Material[] =>
  Array.isArray(mesh.material) ? mesh.material : [mesh.material]

function meshesUnder(root: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

function enrolled(graph: SceneGraph) {
  const root = buildScene(graph, new NeutralMaterialProvider())
  const targets = enrollNearWallTargets(root, graph)
  root.updateMatrixWorld(true)
  return { root, targets }
}

/** The enrolled door room, with the meshes of the wall that faces positive z. */
function doorRoom() {
  const { root, targets } = enrolled(roomWithDoorGraph())
  const bottom = meshesUnder(root).filter((mesh) => mesh.userData.entityId === 'wall:bottom')
  expect(bottom.length).toBeGreaterThan(0)
  return { root, targets, bottom }
}

const appearanceOf = (meshes: THREE.Mesh[]) =>
  meshes.flatMap((mesh) =>
    materialsOf(mesh).map((material) => ({
      opacity: material.opacity,
      transparent: material.transparent,
      depthWrite: material.depthWrite,
      fadedForPicking: isFadedForPicking(mesh),
    })),
  )

const opacitiesOf = (meshes: THREE.Mesh[]): number[] =>
  appearanceOf(meshes).map((appearance) => appearance.opacity)

/** The wall meshes, not openings or furniture, whose materials `target` holds. */
function runMeshesOf(root: THREE.Object3D, target: NearWallTarget): THREE.Mesh[] {
  const held = new Set(target.materials.map((record) => record.material))
  return meshesUnder(root).filter(
    (mesh) =>
      String(mesh.userData.entityId).startsWith('wall:') &&
      materialsOf(mesh).some((material) => held.has(material)),
  )
}

const boundsOf = (meshes: THREE.Mesh[]): THREE.Box3 =>
  meshes.reduce((box, mesh) => box.expandByObject(mesh), new THREE.Box3())

describe('the near-wall fade target of an exterior run', () => {
  it("records each run target's world line and the height range of its meshes", () => {
    const flat = floorSceneGraph(centeredEllFloor())
    const graph: SceneGraph = {
      ...flat,
      nodes: flat.nodes.map((node) => ({ ...node, elevation: UPPER_FLOOR_ELEVATION })),
    }

    const { root, targets } = enrolled(graph)

    const runs = exteriorWalls(graph.walls, graph.rooms, graph.openings)
    const wallTargets = targets.filter((target) => target.kind === 'wall')
    expect(wallTargets).toHaveLength(runs.length)
    wallTargets.forEach((target, index) => {
      const run = runs[index]!
      const from = planToWorld(run.line.from, 0)
      const to = planToWorld(run.line.to, 0)
      const bounds = boundsOf(runMeshesOf(root, target))
      expect(bounds.min.y).toBeGreaterThanOrEqual(UPPER_FLOOR_ELEVATION)
      expect(target).toMatchObject({
        line: { from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z } },
        yMin: bounds.min.y,
        yMax: bounds.max.y,
      })
    })
  })
})

describe('the near-wall fade of a facing run by camera distance', () => {
  it('leaves a facing run solid when the camera is beyond the far fraction', () => {
    const { targets, bottom } = doorRoom()
    const baseline = appearanceOf(bottom)

    updateNearWallTransparency(targets, BEYOND_FAR, SCALE)

    expect(baseline.some((appearance) => appearance.fadedForPicking)).toBe(false)
    expect(appearanceOf(bottom)).toEqual(baseline)
  })

  it('fades a facing run fully when the camera is inside the near fraction', () => {
    const { targets, bottom } = doorRoom()

    updateNearWallTransparency(targets, INSIDE_NEAR, SCALE)

    for (const opacity of opacitiesOf(bottom)) expect(opacity).toBe(FADED_OPACITY)
  })

  it('sets a facing run part way along the ramp', () => {
    const { targets, bottom } = doorRoom()
    const camera = {
      x: MIDDLE_X,
      y: boundsOf(bottom).max.y + HALFWAY_ABOVE_TOP,
      z: HALFWAY_OUT,
    }

    updateNearWallTransparency(targets, camera, SCALE)

    for (const opacity of opacitiesOf(bottom)) {
      expect(opacity).toBeCloseTo(HALFWAY_OPACITY, OPACITY_DIGITS)
    }
  })

  it('measures an upper floor wall run at its elevation as soon as it is enrolled', () => {
    const graph = roomWithDoorGraph()
    const upper = { ...graph.nodes[0]!, elevation: UPPER_FLOOR_ELEVATION }
    const materials = new NeutralMaterialProvider()
    const root = assembleFloorRoot(upper, [buildWallSubgroup({ ...graph, materials })])
    const targets = enrollNearWallTargets(root, graph)
    const camera = { ...INSIDE_NEAR, y: UPPER_FLOOR_ELEVATION + EYE_HEIGHT }

    updateNearWallTransparency(targets, camera, SCALE)

    const bottom = meshesUnder(root).filter((mesh) => mesh.userData.entityId === 'wall:bottom')
    expect(bottom.length).toBeGreaterThan(0)
    for (const opacity of opacitiesOf(bottom)) expect(opacity).toBe(FADED_OPACITY)
  })

  it('keeps a run that does not face the camera solid however close the camera is', () => {
    const { targets, bottom } = doorRoom()
    const baseline = appearanceOf(bottom)

    updateNearWallTransparency(targets, CLOSE_INSIDE_THE_ROOM, SCALE)

    expect(appearanceOf(bottom)).toEqual(baseline)
  })

  it('keeps the direction-only fade when no distance scale is given', () => {
    const { targets, bottom } = doorRoom()

    updateNearWallTransparency(targets, BEYOND_FAR)

    for (const opacity of opacitiesOf(bottom)) expect(opacity).toBe(FADED_OPACITY)
  })
})

/** Every object a frame could replace: targets, their records and lines, and mesh materials. */
const identitiesOf = (root: THREE.Object3D, targets: NearWallTarget[]): unknown[] => [
  ...targets.flatMap((target) => [
    target,
    target.materials,
    ...target.materials.flatMap((record) => [record, record.material, record.baseline]),
    ...(target.kind === 'wall' ? Object.values(target) : []),
  ]),
  ...meshesUnder(root).flatMap(materialsOf),
]

describe('the per-frame cost of the near-wall distance fade', () => {
  it('allocates no new target or material between two frames from the same camera', () => {
    const { root, targets } = doorRoom()
    updateNearWallTransparency(targets, INSIDE_NEAR, SCALE)
    const first = identitiesOf(root, targets)

    updateNearWallTransparency(targets, INSIDE_NEAR, SCALE)

    const second = identitiesOf(root, targets)
    expect(second).toHaveLength(first.length)
    second.forEach((identity, index) => expect(identity).toBe(first[index]))
  })
})
