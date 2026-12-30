import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LEAST_PIVOT_DISTANCE_MM, LEAST_WORKING_DISTANCE_MM } from './orbit-controls'
import {
  cameraAbovePlan,
  controllerOn,
  dragPrimaryButton,
  dragSecondaryButton,
  measuredPane,
  releaseAfterTest,
  releaseControllersAndPanes,
} from './orbit-controls-test-support'

// Spelled out, so that the setup of a case does not follow the exports that one case pins.
const PIVOT_AHEAD_MM = 1
const WORKING_DISTANCE_MM = 2000

const EYE = new THREE.Vector3(1000, 1600, 2000)
const SIGHT = new THREE.Vector3(0.6, -0.2, -0.7).normalize()
const ONE_STEP_IN = -100
const ONE_STEP_OUT = 100
const DRAG_FROM = { x: 400, y: 300 }
const DRAG_TO = { x: 460, y: 300 }
const DIGITS = 6

const pointAhead = (distance: number): THREE.Vector3 => EYE.clone().addScaledVector(SIGHT, distance)

/** A camera at eye height that looks along `SIGHT` at a pivot `pivotDistance` ahead of it. */
function viewFromEye(pivotDistance = PIVOT_AHEAD_MM) {
  const camera = cameraAbovePlan()
  camera.position.copy(EYE)
  const pane = measuredPane()
  const controller = controllerOn(camera, pane)
  controller.setTarget(pointAhead(pivotDistance))
  return { camera, pane, controller }
}

function wheel(pane: HTMLElement, deltaY: number): void {
  pane.dispatchEvent(new WheelEvent('wheel', { deltaY, cancelable: true }))
}

const travelFromEye = (camera: THREE.Camera): number => camera.position.clone().sub(EYE).dot(SIGHT)

const lineOfSight = (camera: THREE.Camera): THREE.Vector3 =>
  camera.getWorldDirection(new THREE.Vector3())

function expectSamePoint(actual: THREE.Vector3Like, expected: THREE.Vector3Like): void {
  expect(actual.x).toBeCloseTo(expected.x, DIGITS)
  expect(actual.y).toBeCloseTo(expected.y, DIGITS)
  expect(actual.z).toBeCloseTo(expected.z, DIGITS)
}

/** The camera is still on its first line of sight and still looks along it. */
function expectOnFirstLineOfSight(camera: THREE.Camera): void {
  expectSamePoint(camera.position, pointAhead(travelFromEye(camera)))
  expectSamePoint(lineOfSight(camera), SIGHT)
}

afterEach(releaseControllersAndPanes)

describe('the least distances of the orbit controls', () => {
  it('works as if the pivot were 2000 mm away and keeps it 1 mm ahead', () => {
    expect(LEAST_WORKING_DISTANCE_MM).toBe(WORKING_DISTANCE_MM)
    expect(LEAST_PIVOT_DISTANCE_MM).toBe(PIVOT_AHEAD_MM)
  })
})

describe('a wheel step with the pivot 1 mm ahead', () => {
  it('moves the camera and the pivot forward by a useful distance on a step in', () => {
    const { camera, pane, controller } = viewFromEye()

    wheel(pane, ONE_STEP_IN)

    expect(travelFromEye(camera)).toBeGreaterThan(50)
    expect(travelFromEye(camera)).toBeLessThan(200)
    expectOnFirstLineOfSight(camera)
    expectSamePoint(
      controller.getTarget(),
      camera.position.clone().addScaledVector(SIGHT, PIVOT_AHEAD_MM),
    )
  })

  it('moves the camera back by a useful distance on a step out and leaves the pivot', () => {
    const { camera, pane, controller } = viewFromEye()

    wheel(pane, ONE_STEP_OUT)

    expect(travelFromEye(camera)).toBeLessThan(-50)
    expect(travelFromEye(camera)).toBeGreaterThan(-200)
    expectOnFirstLineOfSight(camera)
    expectSamePoint(controller.getTarget(), pointAhead(PIVOT_AHEAD_MM))
  })

  it('brings the camera back near its start after three steps in and three out', () => {
    const { camera, pane } = viewFromEye()

    for (let step = 0; step < 3; step += 1) wheel(pane, ONE_STEP_IN)
    expect(travelFromEye(camera)).toBeGreaterThan(150)
    for (let step = 0; step < 3; step += 1) wheel(pane, ONE_STEP_OUT)

    expect(camera.position.distanceTo(EYE)).toBeLessThan(50)
  })

  it('tells a listener about the step', () => {
    const { pane, controller } = viewFromEye()
    const listener = vi.fn()
    controller.onChange(listener)

    wheel(pane, ONE_STEP_IN)

    expect(listener).toHaveBeenCalled()
  })

  it('moves the camera in proportion to a slow scroll of a trackpad', () => {
    const slow = viewFromEye()
    const whole = viewFromEye()

    wheel(slow.pane, -1)
    expect(travelFromEye(slow.camera)).toBeGreaterThan(0.5)
    expect(travelFromEye(slow.camera)).toBeLessThan(2)
    for (let step = 1; step < 100; step += 1) wheel(slow.pane, -1)
    wheel(whole.pane, ONE_STEP_IN)

    expect(Math.abs(travelFromEye(slow.camera) - travelFromEye(whole.camera))).toBeLessThan(10)
  })
})

describe('a drag with the pivot 1 mm ahead', () => {
  it('turns around the pivot on a primary drag', () => {
    const { camera, pane, controller } = viewFromEye()

    dragPrimaryButton(pane, DRAG_FROM, DRAG_TO)

    expect(lineOfSight(camera).angleTo(SIGHT)).toBeGreaterThan(0.1)
    expectSamePoint(controller.getTarget(), pointAhead(PIVOT_AHEAD_MM))
    expect(camera.position.distanceTo(pointAhead(PIVOT_AHEAD_MM))).toBeCloseTo(
      PIVOT_AHEAD_MM,
      DIGITS,
    )
  })

  it.each([PIVOT_AHEAD_MM, 500, 1000])(
    'pans with the pivot %i mm away as far as with it 2000 mm away',
    (pivotDistance) => {
      const near = viewFromEye(pivotDistance)
      const far = viewFromEye(WORKING_DISTANCE_MM)

      dragSecondaryButton(near.pane, DRAG_FROM, DRAG_TO)
      dragSecondaryButton(far.pane, DRAG_FROM, DRAG_TO)

      const moved = near.camera.position.clone().sub(EYE)
      expect(moved.distanceTo(far.camera.position.clone().sub(EYE))).toBeLessThan(1)
      expectSamePoint(near.controller.getTarget(), pointAhead(pivotDistance).add(moved))
    },
  )

  it('pans as far as with the pivot 2000 mm away right after a step out', () => {
    const near = viewFromEye()
    const far = viewFromEye(WORKING_DISTANCE_MM)
    wheel(near.pane, ONE_STEP_OUT)
    // The pan takes its directions from the camera matrix, which each drawn frame brings up to date.
    near.camera.updateMatrixWorld()
    far.camera.updateMatrixWorld()
    const cameraBefore = near.camera.position.clone()
    const pivotBefore = new THREE.Vector3().copy(near.controller.getTarget())

    dragSecondaryButton(near.pane, DRAG_FROM, DRAG_TO)
    dragSecondaryButton(far.pane, DRAG_FROM, DRAG_TO)

    const farMoved = far.camera.position.clone().sub(EYE)
    const pivotMoved = new THREE.Vector3().copy(near.controller.getTarget()).sub(pivotBefore)
    expect(near.camera.position.clone().sub(cameraBefore).distanceTo(farMoved)).toBeLessThan(1)
    expect(pivotMoved.distanceTo(farMoved)).toBeLessThan(1)
  })
})

describe('a wheel step in that does not reach the pivot', () => {
  it('moves the camera by a useful distance and leaves the pivot where it is', () => {
    const { camera, pane, controller } = viewFromEye(1000)

    wheel(pane, ONE_STEP_IN)

    expect(travelFromEye(camera)).toBeGreaterThan(90)
    expect(travelFromEye(camera)).toBeLessThan(110)
    expectSamePoint(controller.getTarget(), pointAhead(1000))
    expectOnFirstLineOfSight(camera)
  })
})

describe('a drag with the pivot exactly on the camera', () => {
  it('keeps the camera and the pivot at finite positions on a secondary drag', () => {
    const { camera, pane, controller } = viewFromEye(0)

    dragSecondaryButton(pane, DRAG_FROM, DRAG_TO)

    const pivot = new THREE.Vector3().copy(controller.getTarget())
    expect(camera.position.toArray().map(Number.isFinite)).toEqual([true, true, true])
    expect(pivot.toArray().map(Number.isFinite)).toEqual([true, true, true])
  })
})

describe('a zoom in that reaches the pivot', () => {
  it('moves the pivot ahead, so the camera is never beyond it or turned around', () => {
    const { camera, pane, controller } = viewFromEye(50)

    wheel(pane, -1000)

    expectOnFirstLineOfSight(camera)
    expectSamePoint(
      controller.getTarget(),
      camera.position.clone().addScaledVector(SIGHT, PIVOT_AHEAD_MM),
    )
  })

  it('moves the camera at least 90 mm on each of 30 steps in from 2100 mm', () => {
    const { camera, pane } = viewFromEye(2100)
    const travels: number[] = []

    for (let step = 0; step < 30; step += 1) {
      const before = travelFromEye(camera)
      wheel(pane, ONE_STEP_IN)
      travels.push(travelFromEye(camera) - before)
    }

    expect(Math.min(...travels)).toBeGreaterThan(90)
  })
})

/** The plain controls of three on their own camera and pane, set up as `viewFromEye` is. */
function plainViewFromEye(pivotDistance: number) {
  const camera = cameraAbovePlan()
  camera.position.copy(EYE)
  const pane = measuredPane()
  const controls = new OrbitControls(camera, pane)
  releaseAfterTest(() => controls.dispose())
  controls.target.copy(pointAhead(pivotDistance))
  controls.update()
  return { camera, pane, controls }
}

describe('the orbit controls with the pivot 8000 mm away', () => {
  it.each<[string, (pane: HTMLElement) => void]>([
    ['a wheel step in', (pane) => wheel(pane, ONE_STEP_IN)],
    ['a wheel step out', (pane) => wheel(pane, ONE_STEP_OUT)],
    ['a pan', (pane) => dragSecondaryButton(pane, DRAG_FROM, DRAG_TO)],
  ])('answers %s as the plain controls of three do', (_gesture, perform) => {
    const ours = viewFromEye(8000)
    const plain = plainViewFromEye(8000)

    perform(ours.pane)
    perform(plain.pane)

    expect(ours.camera.position.distanceTo(EYE)).toBeGreaterThan(1)
    expectSamePoint(ours.camera.position, plain.camera.position)
    expectSamePoint(ours.controller.getTarget(), plain.controls.target)
  })
})
