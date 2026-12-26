import * as THREE from 'three'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { createOrbitController } from './orbit-controls'
import {
  cameraAbovePlan,
  controllerOn,
  dragSecondaryButton,
  measuredPane,
  releaseControllersAndPanes,
} from './orbit-controls-test-support'

const CAMERA_FIELD_OF_VIEW_DEGREES = 50
const CAMERA_ASPECT_RATIO = 1
const CAMERA_NEAR_PLANE = 1
const CAMERA_FAR_PLANE = 10000
const CAMERA_START_DISTANCE = 100
const DIRECTION_PRECISION_DIGITS = 4

const cameraAtOrigin = (): THREE.PerspectiveCamera => {
  const camera = new THREE.PerspectiveCamera(
    CAMERA_FIELD_OF_VIEW_DEGREES,
    CAMERA_ASPECT_RATIO,
    CAMERA_NEAR_PLANE,
    CAMERA_FAR_PLANE,
  )
  camera.position.set(0, 0, CAMERA_START_DISTANCE)
  return camera
}

const PAN_PRECISION_DIGITS = 6
const MINIMUM_CAMERA_TRAVEL = 1
const FRAMED_PIVOT = { x: 2000, y: 1200, z: -1500 }
const DRAG_START = { x: 400, y: 300 }
const DRAG_END = { x: 460, y: 330 }
const GIVEN_PIVOT = { x: 100, y: 200, z: -300 }
const CHANGED_COORDINATE = 999
const AIMED_PIVOT = { x: 100, y: 0, z: 0 }
const OTHER_PIVOT = { x: -100, y: 0, z: 0 }

afterEach(releaseControllersAndPanes)

describe('createOrbitController', () => {
  it('aims the camera at the target after setTarget', () => {
    const camera = cameraAtOrigin()
    const domElement = document.createElement('div')
    const controller = createOrbitController(camera, domElement)

    controller.setTarget({ x: 100, y: 0, z: 0 })

    const worldDirection = camera.getWorldDirection(new THREE.Vector3())
    const expectedDirection = new THREE.Vector3(100, 0, -100).normalize()
    expect(worldDirection.x).toBeCloseTo(expectedDirection.x, DIRECTION_PRECISION_DIGITS)
    expect(worldDirection.y).toBeCloseTo(expectedDirection.y, DIRECTION_PRECISION_DIGITS)
    expect(worldDirection.z).toBeCloseTo(expectedDirection.z, DIRECTION_PRECISION_DIGITS)

    controller.dispose()
  })

  it('toggles enablement and disposes without throwing', () => {
    const camera = cameraAtOrigin()
    const domElement = document.createElement('div')
    const controller = createOrbitController(camera, domElement)

    expect(() => {
      controller.setEnabled(false)
      controller.setEnabled(true)
      controller.update()
      controller.dispose()
    }).not.toThrow()
  })

  it('hands out the pivot it was given as a plain value', () => {
    const controller = controllerOn(cameraAtOrigin(), document.createElement('div'))

    controller.setTarget(GIVEN_PIVOT)

    expect(controller.getTarget()).toStrictEqual(GIVEN_PIVOT)
  })

  it('hands out the pivot a secondary-button drag panned to', () => {
    const camera = cameraAbovePlan()
    const pane = measuredPane()
    const controller = controllerOn(camera, pane)
    controller.setTarget(FRAMED_PIVOT)
    const before = camera.position.clone()

    dragSecondaryButton(pane, DRAG_START, DRAG_END)

    const moved = camera.position.clone().sub(before)
    expect(moved.length()).toBeGreaterThan(MINIMUM_CAMERA_TRAVEL)
    const panned = controller.getTarget()
    expect(panned.x).toBeCloseTo(FRAMED_PIVOT.x + moved.x, PAN_PRECISION_DIGITS)
    expect(panned.y).toBeCloseTo(FRAMED_PIVOT.y + moved.y, PAN_PRECISION_DIGITS)
    expect(panned.z).toBeCloseTo(FRAMED_PIVOT.z + moved.z, PAN_PRECISION_DIGITS)
  })

  it('hands out a copy, so changing it does not move the pivot', () => {
    const controller = controllerOn(cameraAtOrigin(), document.createElement('div'))
    controller.setTarget(GIVEN_PIVOT)

    const copy = controller.getTarget()
    copy.x = CHANGED_COORDINATE

    expect(controller.getTarget()).toStrictEqual(GIVEN_PIVOT)
  })

  it('tells a listener when the camera moves to aim at a new pivot', () => {
    const controller = controllerOn(cameraAtOrigin(), document.createElement('div'))
    const listener = vi.fn()
    controller.onChange(listener)

    controller.setTarget(AIMED_PIVOT)

    expect(listener).toHaveBeenCalled()
  })

  it('stays quiet on an update that moves nothing, since damping is off', () => {
    const controller = controllerOn(cameraAtOrigin(), document.createElement('div'))
    controller.setTarget(AIMED_PIVOT)
    const listener = vi.fn()
    controller.onChange(listener)

    controller.update()

    expect(listener).not.toHaveBeenCalled()
  })

  it('stops telling a listener once it unsubscribes', () => {
    const controller = controllerOn(cameraAtOrigin(), document.createElement('div'))
    const listener = vi.fn()
    const unsubscribe = controller.onChange(listener)
    unsubscribe()

    controller.setTarget(OTHER_PIVOT)

    expect(listener).not.toHaveBeenCalled()
  })
})
