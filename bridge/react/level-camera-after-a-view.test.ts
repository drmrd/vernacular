import { afterEach, describe, expect, it } from 'vitest'

import { cameraPresetPose, type Bounds3 } from '../../core'
import type { OrbitController } from '../../engine'
import { PerspectiveCamera } from '../../engine/testing'
import { applyCameraPose } from './fit-camera'
import {
  controlsOn,
  drag,
  expectLevelHorizon,
  FOV_DEGREES,
  PANE,
  pictureAxes,
  releaseControlsAndPanes,
  VIEWPORT,
  walkFrom,
} from './orbit-walk-test-support'
import { stepWalkFrame } from './walk-session'

// An invented two-story house, ten by eight meters.
const HOUSE: Bounds3 = { min: { x: 0, y: 0, z: -8000 }, max: { x: 10000, y: 6000, z: 0 } }

// A drag of one pane height turns the orbit a full circle.
const QUARTER_TURN_PX = PANE.height / 4
const TILT_PX = 100
const QUARTER_TURN_RAD = Math.PI / 2
const ONE_FRAME_SECONDS = 1 / 60

afterEach(releaseControlsAndPanes)

const orbitingCamera = () => controlsOn(new PerspectiveCamera(FOV_DEGREES, VIEWPORT.aspect))

function showView(
  view: 'top' | 'south',
  camera: PerspectiveCamera,
  controller: OrbitController,
): void {
  const pose = cameraPresetPose(view, HOUSE, VIEWPORT)
  applyCameraPose(camera, pose)
  controller.setTarget(pose.target)
}

function expectPlanNorthAtTop(camera: PerspectiveCamera): void {
  const { up } = pictureAxes(camera)
  expect(up.x).toBeCloseTo(0, 3)
  expect(up.y).toBeCloseTo(0, 3)
  expect(up.z).toBeCloseTo(-1, 3)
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
