import { afterEach, describe, expect, it } from 'vitest'

import {
  cameraPresetPose,
  emptyOpeningInteraction,
  type Bounds3,
  type OpeningPose,
} from '../../core'
import { createOrbitController, type OrbitController } from '../../engine'
import { PerspectiveCamera } from '../../engine/testing'
import { applyCameraPose } from './fit-camera'
import { emptyWalkInput, seedWalkState, stepWalkFrame, type WalkFrameContext } from './walk-session'

// An invented two-story house, ten by eight meters.
const HOUSE: Bounds3 = { min: { x: 0, y: 0, z: -8000 }, max: { x: 10000, y: 6000, z: 0 } }

const FOV_DEGREES = 50
const PANE = { width: 800, height: 600 }
const VIEWPORT = { aspect: PANE.width / PANE.height, fovRadians: (FOV_DEGREES * Math.PI) / 180 }

// A drag of one pane height turns the orbit a full circle.
const QUARTER_TURN_PX = PANE.height / 4
const TILT_PX = 100
const DRAG_START = { x: 100, y: 400 }
const QUARTER_TURN_RAD = Math.PI / 2

const PRIMARY_BUTTON = 0
const POINTER_ID = 1
const ONE_FRAME_SECONDS = 1 / 60
const WALK_RADIUS_MM = 250

const releases: Array<() => void> = []

afterEach(() => {
  releases.splice(0).forEach((release) => release())
})

// jsdom has no layout and no pointer capture, and the orbit divides by the pane height.
function measuredPane(): HTMLElement {
  const pane = document.createElement('div')
  Object.defineProperty(pane, 'clientHeight', { value: PANE.height })
  Object.defineProperty(pane, 'clientWidth', { value: PANE.width })
  pane.setPointerCapture = () => {}
  pane.releasePointerCapture = () => {}
  pane.hasPointerCapture = () => false
  document.body.appendChild(pane)
  releases.push(() => pane.remove())
  return pane
}

function primaryPointer(type: string, at: { x: number; y: number }): MouseEvent {
  const event = new MouseEvent(type, {
    bubbles: true,
    button: PRIMARY_BUTTON,
    clientX: at.x,
    clientY: at.y,
  })
  Object.defineProperty(event, 'pointerId', { value: POINTER_ID })
  Object.defineProperty(event, 'pointerType', { value: 'mouse' })
  return event
}

// The press lands on the pane; the controls hear the move and the release on the document.
function drag(pane: HTMLElement, by: { x: number; y: number }): void {
  const to = { x: DRAG_START.x + by.x, y: DRAG_START.y + by.y }
  pane.dispatchEvent(primaryPointer('pointerdown', DRAG_START))
  document.dispatchEvent(primaryPointer('pointermove', to))
  document.dispatchEvent(primaryPointer('pointerup', to))
}

// The controls exist before the view is chosen, as in the app.
function orbitingCamera() {
  const camera = new PerspectiveCamera(FOV_DEGREES, VIEWPORT.aspect)
  const pane = measuredPane()
  const controller = createOrbitController(camera, pane)
  releases.push(() => controller.dispose())
  return { camera, pane, controller }
}

function showView(
  view: 'top' | 'south',
  camera: PerspectiveCamera,
  controller: OrbitController,
): void {
  const pose = cameraPresetPose(view, HOUSE, VIEWPORT)
  applyCameraPose(camera, pose)
  controller.setTarget(pose.target)
}

// The world directions of the right and top edges of the picture.
function pictureAxes(camera: PerspectiveCamera) {
  camera.updateWorldMatrix(true, false)
  const [rx = 0, ry = 0, rz = 0, , ux = 0, uy = 0, uz = 0] = camera.matrixWorld.elements
  return { right: { x: rx, y: ry, z: rz }, up: { x: ux, y: uy, z: uz } }
}

function expectLevelHorizon(camera: PerspectiveCamera): void {
  const { right, up } = pictureAxes(camera)
  expect(right.y).toBeCloseTo(0)
  expect(up.y).toBeGreaterThan(0)
}

function expectPlanNorthAtTop(camera: PerspectiveCamera): void {
  const { up } = pictureAxes(camera)
  expect(up.x).toBeCloseTo(0, 3)
  expect(up.y).toBeCloseTo(0, 3)
  expect(up.z).toBeCloseTo(-1, 3)
}

function walkFrom(camera: PerspectiveCamera): WalkFrameContext {
  return {
    camera,
    state: { current: seedWalkState(camera, 0) },
    input: { current: emptyWalkInput() },
    openings: { current: [] },
    interaction: { current: emptyOpeningInteraction() },
    openness: { current: new Map<string, OpeningPose>() },
    collisionInputs: {
      walls: [],
      openings: [],
      furnitureSegments: [],
      radius: WALK_RADIUS_MM,
      floorElevationMm: 0,
    },
  }
}

describe('the camera after Top down', () => {
  it.each([0, 1, 2, 3])(
    'keeps the horizon level in an orbit that turns %i quarter turns',
    (quarterTurns) => {
      const { camera, pane, controller } = orbitingCamera()
      showView('top', camera, controller)

      drag(pane, { x: quarterTurns * QUARTER_TURN_PX, y: -TILT_PX })

      expectLevelHorizon(camera)
      expect(pictureAxes(camera).right.x).toBeCloseTo(Math.cos(quarterTurns * QUARTER_TURN_RAD))
    },
  )

  it('shows plan north at the top of the picture until the first drag', () => {
    const { camera, controller } = orbitingCamera()

    showView('top', camera, controller)
    expectPlanNorthAtTop(camera)
    controller.update()

    expectPlanNorthAtTop(camera)
  })

  it('starts a walk heading north, with a level horizon also after looking to the side', () => {
    const { camera, controller } = orbitingCamera()
    showView('top', camera, controller)
    const walk = walkFrom(camera)
    expect(walk.state.current.yaw).toBeCloseTo(0)

    stepWalkFrame(walk, ONE_FRAME_SECONDS)
    expectLevelHorizon(camera)
    walk.input.current.yawDelta = QUARTER_TURN_RAD
    stepWalkFrame(walk, ONE_FRAME_SECONDS)

    expect(Math.abs(walk.state.current.yaw)).toBeCloseTo(QUARTER_TURN_RAD)
    expectLevelHorizon(camera)
  })

  it('leaves the south view level', () => {
    const { camera, controller } = orbitingCamera()
    showView('top', camera, controller)

    showView('south', camera, controller)

    expectLevelHorizon(camera)
  })
})
