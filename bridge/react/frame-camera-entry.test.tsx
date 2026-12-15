import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import {
  entryPose,
  frameSceneCamera,
  withDepthRangeOf,
  type Bounds3,
  type CameraPose,
  type PlanDirection,
  type Side,
} from '../../core'
import { fitCameraToBounds } from './fit-camera'
import type { FramingBoxes } from '../../engine'
import { FrameCamera } from './scene-camera-effects'
import { useSceneNavigation, type SceneNavigationState } from './use-scene-navigation'

type Vec3Recorder = Mock<(x: number, y: number, z: number) => void>

interface RecordingCamera {
  fov: number
  near: number
  far: number
  position: { set: Vec3Recorder }
  up: { set: Vec3Recorder }
  lookAt: Vec3Recorder
  updateProjectionMatrix: Mock<() => void>
}

function makeCamera(): RecordingCamera {
  return {
    fov: 75,
    near: 0,
    far: 0,
    position: { set: vi.fn() },
    up: { set: vi.fn() },
    lookAt: vi.fn(),
    updateProjectionMatrix: vi.fn(),
  }
}

const collaborators = vi.hoisted(() => ({
  threeState: {} as Record<string, unknown>,
}))

// The 3D library's hooks are the only collaborator: a recording camera and a fixed viewport
// let each test read where the component put the camera without a canvas or a GPU.
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

const SIZE = { width: 800, height: 400 }
const VIEWPORT = { aspect: 2, fovRadians: (75 * Math.PI) / 180 }
const PRECISION = 5

/** The box of the upper floor alone: what the fit frames. */
const UPPER: Bounds3 = {
  min: { x: 0, y: 3000, z: 0 },
  max: { x: 10000, y: 5700, z: 8000 },
}
/** The box of everything drawn, the floors below included: what the depth range covers. */
const DRAWN: Bounds3 = {
  min: { x: 0, y: 0, z: 0 },
  max: { x: 10000, y: 5700, z: 8000 },
}
const BOXES: FramingBoxes = { framingBounds: UPPER, bounds: DRAWN }

const SOUTH_FRONT: PlanDirection = { x: 0, y: -1 }

function installRecordingCamera(): RecordingCamera {
  const camera = makeCamera()
  collaborators.threeState = { camera, size: SIZE, invalidate: vi.fn() }
  return camera
}

type Xyz = [number, number, number]

function lastCallXyz(spy: Vec3Recorder): Xyz {
  const call = spy.mock.calls.at(-1)
  return (call ?? [Number.NaN, Number.NaN, Number.NaN]) as Xyz
}

function expectXyz(actual: Xyz, expected: { x: number; y: number; z: number }): void {
  expect(actual[0]).toBeCloseTo(expected.x, PRECISION)
  expect(actual[1]).toBeCloseTo(expected.y, PRECISION)
  expect(actual[2]).toBeCloseTo(expected.z, PRECISION)
}

function expectCameraAt(camera: RecordingCamera, pose: CameraPose): void {
  expectXyz(lastCallXyz(camera.position.set), pose.position)
  expectXyz(lastCallXyz(camera.lookAt), pose.target)
  expect(camera.near).toBeCloseTo(pose.near, PRECISION)
  expect(camera.far).toBeCloseTo(pose.far, PRECISION)
}

function entryPoseOfDrawnScene(side: Side): CameraPose {
  return withDepthRangeOf(entryPose(UPPER, SOUTH_FRONT, side, VIEWPORT), DRAWN)
}

function cornerPoseOfDrawnScene(): CameraPose {
  return withDepthRangeOf(frameSceneCamera(UPPER, VIEWPORT), DRAWN)
}

/** Renders FrameCamera under the real navigation state, so a test can take the camera and reset it. */
function renderUnderNavigation(side: Side): { nav: () => SceneNavigationState } {
  let latest: SceneNavigationState | undefined
  function Host() {
    const nav = useSceneNavigation()
    latest = nav
    return (
      <FrameCamera boxes={BOXES} active={!nav.userControlled} front={SOUTH_FRONT} side={side} />
    )
  }
  render(<Host />)
  return {
    nav: () => {
      if (latest === undefined) throw new Error('the host has not rendered')
      return latest
    },
  }
}

afterEach(cleanup)

describe('FrameCamera entry view', () => {
  it.each<Side>(['left', 'right'])(
    'fits the camera to the entry pose of the front turned toward the %s side',
    (side) => {
      const camera = installRecordingCamera()

      render(<FrameCamera boxes={BOXES} active front={SOUTH_FRONT} side={side} />)

      expectCameraAt(camera, entryPoseOfDrawnScene(side))
    },
  )

  it('fits the camera to the entry pose again after the user takes the camera and resets the view', () => {
    const camera = installRecordingCamera()
    const { nav } = renderUnderNavigation('left')
    expectCameraAt(camera, entryPoseOfDrawnScene('left'))

    act(() => nav().markUserControlled())
    camera.position.set.mockClear()
    act(() => nav().resetView())

    expect(camera.position.set).toHaveBeenCalledTimes(1)
    expectCameraAt(camera, entryPoseOfDrawnScene('left'))
  })

  it('keeps the present corner fit when no front is given', () => {
    const camera = installRecordingCamera()

    render(<FrameCamera boxes={BOXES} active />)

    expectCameraAt(camera, cornerPoseOfDrawnScene())
  })
})

describe('fitCameraToBounds', () => {
  it('still frames the bounds with the corner fit the scene harness pins', () => {
    const camera = makeCamera()

    fitCameraToBounds(camera, DRAWN, SIZE)

    const expected = frameSceneCamera(DRAWN, VIEWPORT)
    expectCameraAt(camera, expected)
  })
})
