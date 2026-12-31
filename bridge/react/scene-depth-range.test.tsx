import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import { cameraDepthRange, frameSceneCamera, type Bounds3 } from '../../core'
import { PresetCamera, type PresetRequest } from './scene-camera-effects'
import { SceneDepthRange } from './scene-depth-range'

type Vec3Recorder = Mock<(x: number, y: number, z: number) => void>
type FrameStep = (state: Record<string, unknown>, deltaSeconds: number) => void

const collaborators = vi.hoisted(() => ({
  threeState: {} as Record<string, unknown>,
  invalidate: vi.fn(),
  frameStep: undefined as FrameStep | undefined,
  framePriority: undefined as number | undefined,
}))

// The 3D library's hooks are the only collaborator: a recording camera and a fixed viewport
// let each test read the planes without a canvas or a GPU.
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
  useFrame: (step: FrameStep, priority?: number) => {
    collaborators.frameStep = step
    collaborators.framePriority = priority
  },
}))

const PANE = { width: 800, height: 400 }
const WIDE_PANE = { width: 1200, height: 400 }
/** 25 mm less than the 200 mm a walker keeps from a wall, to the corner of a 50 degree view. */
const WALK_NEAR_IN_PANE = 121.1
const WALK_NEAR_IN_WIDE_PANE = 98.2

function boxTo(x: number, y: number, z: number): Bounds3 {
  return { min: { x: 0, y: 0, z: 0 }, max: { x, y, z } }
}

const ONE_FLOOR = boxTo(10000, 2700, 8000)
const TEN_TIMES_AS_LONG = boxTo(100000, 2700, 8000)
const LARGE = boxTo(32000, 7000, 24000)
const LOT = boxTo(48000, 8000, 36000)
const QUARTER_OF_LOT = boxTo(12000, 2000, 9000)
/** The viewport of `PANE` through the recording camera. */
const PANE_VIEWPORT = { aspect: 2, fovRadians: (50 * Math.PI) / 180 }
const ROUNDING = 1e-6
const FRAME_SECONDS = 1 / 60

function planesOf(box: Bounds3): { near: number; far: number } {
  return cameraDepthRange(Math.hypot(box.max.x, box.max.y, box.max.z))
}

function installRecordingCamera() {
  const camera = {
    fov: 50,
    near: 1,
    far: 2,
    position: { x: 0, y: 0, z: 0, set: vi.fn() as Vec3Recorder },
    up: { set: vi.fn() as Vec3Recorder },
    lookAt: vi.fn() as Vec3Recorder,
    updateProjectionMatrix: vi.fn<() => void>(),
  }
  collaborators.invalidate.mockClear()
  collaborators.frameStep = undefined
  collaborators.threeState = { camera, size: PANE, invalidate: collaborators.invalidate }
  return camera
}

/** Renders the depth range once, then forgets that first application. */
function renderSettled(bounds: Bounds3, walking: boolean) {
  const camera = installRecordingCamera()
  const view = render(<SceneDepthRange bounds={bounds} walking={walking} />)
  camera.updateProjectionMatrix.mockClear()
  collaborators.invalidate.mockClear()
  return { camera, ...view }
}

function drawFrame(): void {
  collaborators.frameStep?.(collaborators.threeState, FRAME_SECONDS)
}

function expectPlanes(
  camera: { near: number; far: number },
  expected: { near: number; far: number },
): void {
  expect(camera.near).toBeCloseTo(expected.near, 1)
  expect(camera.far).toBeCloseTo(expected.far, 1)
}

afterEach(cleanup)

describe('SceneDepthRange', () => {
  it('moves the planes out to a model that has grown, and asks for a frame', () => {
    const { camera, rerender } = renderSettled(ONE_FLOOR, false)

    rerender(<SceneDepthRange bounds={TEN_TIMES_AS_LONG} walking={false} />)

    expectPlanes(camera, planesOf(TEN_TIMES_AS_LONG))
    expect(camera.updateProjectionMatrix).toHaveBeenCalled()
    expect(collaborators.invalidate).toHaveBeenCalled()
  })

  it('never moves or turns the camera the user has steered', () => {
    const { camera, rerender } = renderSettled(ONE_FLOOR, false)

    rerender(<SceneDepthRange bounds={TEN_TIMES_AS_LONG} walking={false} />)
    rerender(<SceneDepthRange bounds={TEN_TIMES_AS_LONG} walking />)

    expect(camera.position.set).not.toHaveBeenCalled()
    expect(camera.lookAt).not.toHaveBeenCalled()
    expect(camera.up.set).not.toHaveBeenCalled()
  })

  it('still reaches past a model that shrank far from the eye of a steered camera', () => {
    const { camera, rerender } = renderSettled(LOT, false)
    const eye = frameSceneCamera(LOT, PANE_VIEWPORT).position
    Object.assign(camera.position, eye)

    rerender(<SceneDepthRange bounds={QUARTER_OF_LOT} walking={false} />)

    const toCenter = Math.hypot(eye.x - 6000, eye.y - 1000, eye.z - 4500)
    const halfDiagonal = Math.hypot(12000, 2000, 9000) / 2
    expect(camera.far).toBeGreaterThanOrEqual(toCenter + halfDiagonal - ROUNDING)
    expect(camera.near).toBeCloseTo(planesOf(QUARTER_OF_LOT).near, 1)
    expect(camera.position).toMatchObject(eye)
    expect(camera.position.set).not.toHaveBeenCalled()
    expect(camera.lookAt).not.toHaveBeenCalled()
  })

  it('follows a steered camera that moves farther out with no new render', () => {
    const { camera, rerender } = renderSettled(LOT, false)
    const eye = frameSceneCamera(LOT, PANE_VIEWPORT).position
    Object.assign(camera.position, eye)
    rerender(<SceneDepthRange bounds={QUARTER_OF_LOT} walking={false} />)
    camera.updateProjectionMatrix.mockClear()
    collaborators.invalidate.mockClear()
    const center = { x: 6000, y: 1000, z: 4500 }
    const fartherOut = {
      x: center.x + (eye.x - center.x) * 1.2,
      y: center.y + (eye.y - center.y) * 1.2,
      z: center.z + (eye.z - center.z) * 1.2,
    }

    Object.assign(camera.position, fartherOut)
    drawFrame()
    drawFrame()

    const toCenter = Math.hypot(eye.x - center.x, eye.y - center.y, eye.z - center.z) * 1.2
    const halfDiagonal = Math.hypot(12000, 2000, 9000) / 2
    expect(camera.far).toBeGreaterThanOrEqual(toCenter + halfDiagonal - ROUNDING)
    expect(camera.updateProjectionMatrix).toHaveBeenCalledTimes(1)
    expect(collaborators.invalidate).not.toHaveBeenCalled()
    // Any other priority would turn off the automatic render.
    expect(collaborators.framePriority ?? 0).toBe(0)
    expect(camera.position).toMatchObject(fartherOut)
    expect(camera.position.set).not.toHaveBeenCalled()
  })

  it('brings the near plane inside the stop distance when a walk starts', () => {
    const { camera, rerender } = renderSettled(LARGE, false)

    rerender(<SceneDepthRange bounds={LARGE} walking />)

    expectPlanes(camera, { near: WALK_NEAR_IN_PANE, far: planesOf(LARGE).far })
  })

  it('keeps the walk near plane in the frames of a walk', () => {
    const { camera } = renderSettled(LARGE, true)

    drawFrame()

    expectPlanes(camera, { near: WALK_NEAR_IN_PANE, far: planesOf(LARGE).far })
    expect(camera.updateProjectionMatrix).not.toHaveBeenCalled()
  })

  it('gives the framing near plane back when the walk ends', () => {
    const { camera, rerender } = renderSettled(LARGE, true)

    rerender(<SceneDepthRange bounds={LARGE} walking={false} />)

    expectPlanes(camera, planesOf(LARGE))
  })

  it('brings the near plane closer still when the pane widens during a walk', () => {
    const { camera, rerender } = renderSettled(LARGE, true)

    collaborators.threeState = { ...collaborators.threeState, size: WIDE_PANE }
    rerender(<SceneDepthRange bounds={LARGE} walking />)

    expectPlanes(camera, { near: WALK_NEAR_IN_WIDE_PANE, far: planesOf(LARGE).far })
  })

  it.each([false, true])('leaves the camera alone with no model (walking: %s)', (walking) => {
    const camera = installRecordingCamera()

    render(<SceneDepthRange bounds={null} walking={walking} />)

    expectPlanes(camera, { near: 1, far: 2 })
    expect(camera.updateProjectionMatrix).not.toHaveBeenCalled()
    expect(collaborators.invalidate).not.toHaveBeenCalled()
  })

  it('asks for no frame when a box of the same size is drawn again', () => {
    const { camera, rerender } = renderSettled(ONE_FLOOR, false)

    rerender(<SceneDepthRange bounds={{ ...ONE_FLOOR }} walking={false} />)

    expect(camera.updateProjectionMatrix).not.toHaveBeenCalled()
    expect(collaborators.invalidate).not.toHaveBeenCalled()
  })

  it('keeps the walk near plane when a preset is requested during a walk', () => {
    const camera = installRecordingCamera()
    const boxes = { framingBounds: LARGE, bounds: LARGE }
    const walkingView = (request: PresetRequest | null) => (
      <>
        <PresetCamera request={request} boxes={boxes} doorway={null} onApplied={() => {}} />
        <SceneDepthRange bounds={LARGE} walking />
      </>
    )
    const { rerender } = render(walkingView(null))

    rerender(walkingView({ preset: 'north', nonce: 1 }))

    expect(camera.position.set).toHaveBeenCalled()
    expectPlanes(camera, { near: WALK_NEAR_IN_PANE, far: planesOf(LARGE).far })
  })
})
