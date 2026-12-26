import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import {
  cameraAbovePlan,
  controllerOn,
  measuredPane,
  releaseControllersAndPanes,
} from './orbit-controls-test-support'

const PIVOT_AHEAD_MM = 1
const DIGITS = 6
const PIVOT_BEFORE_THE_WALK = new THREE.Vector3(0, 1200, -1500)
const WALKED_TO = new THREE.Vector3(3000, 1600, -2000)
// How far off the point is that the walker looks at; only its direction matters.
const LOOK_AT_DISTANCE_MM = 5000
const HEADING_X = 0.6
const HEADING_Z = -0.8

function sightAt(elevationDegrees: number): THREE.Vector3 {
  const elevation = THREE.MathUtils.degToRad(elevationDegrees)
  const level = Math.cos(elevation)
  return new THREE.Vector3(HEADING_X * level, Math.sin(elevation), HEADING_Z * level)
}

/** A camera that a walk moved and turned after the controls last set their pivot. */
function walkedAway(sight: THREE.Vector3) {
  const camera = cameraAbovePlan()
  const controller = controllerOn(camera, measuredPane())
  controller.setTarget(PIVOT_BEFORE_THE_WALK)
  controller.setEnabled(false)
  camera.position.copy(WALKED_TO)
  camera.lookAt(WALKED_TO.clone().addScaledVector(sight, LOOK_AT_DISTANCE_MM))
  return { camera, controller }
}

function expectSamePoint(actual: THREE.Vector3Like, expected: THREE.Vector3Like): void {
  expect(actual.x).toBeCloseTo(expected.x, DIGITS)
  expect(actual.y).toBeCloseTo(expected.y, DIGITS)
  expect(actual.z).toBeCloseTo(expected.z, DIGITS)
}

afterEach(releaseControllersAndPanes)

describe('aiming the orbit pivot ahead', () => {
  it.each([
    ['level', 0],
    ['60 degrees up', 60],
    ['60 degrees down', -60],
  ])('puts the pivot 1 mm along a %s look and leaves the view alone', (_look, elevation) => {
    const sight = sightAt(elevation)
    const { camera, controller } = walkedAway(sight)

    controller.aimAhead()

    expectSamePoint(camera.position, WALKED_TO)
    expectSamePoint(camera.getWorldDirection(new THREE.Vector3()), sight)
    expectSamePoint(
      controller.getTarget(),
      WALKED_TO.clone().addScaledVector(sight, PIVOT_AHEAD_MM),
    )
  })
})
