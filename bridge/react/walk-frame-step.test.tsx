import { act, cleanup, render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WALK_SPEED_MM_PER_S, type WalkState } from '../../core'
import { openPartsWith } from '../open-parts-test-support'
import {
  twoFloorEnvironment,
  type TwoFloorEnvironment,
} from './use-opening-motion-floors-test-support'
import { MAX_FRAME_STEP_S } from './frame-step'
import { WalkCameraControls } from './walk-camera-controls'
import { drawFrame, frameSubscribers, threeState } from './walk-frame-fiber-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./walk-frame-fiber-test-support')).fiberStandIn(),
)

type ControlsProps = ComponentProps<typeof WalkCameraControls>

// Far from every wall of the two-floor project, facing the default heading.
const POSE_IN_THE_OPEN: WalkState = {
  position: { x: 2000, y: 1700, z: 10000 },
  yaw: 0,
  pitch: 0,
}
const SMALL_FRAME_S = 0.05
const HUGE_FRAME_S = 5
const FRAME_CAP = 200
const invalidate = threeState.invalidate

function pressKey(type: 'keydown' | 'keyup', code: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { code }))
  })
}

function drawnFrameRequestsAnother(delta = SMALL_FRAME_S): boolean {
  invalidate.mockClear()
  drawFrame(delta)
  return invalidate.mock.calls.length > 0
}

function lastCameraPosition(): { x: number; z: number } {
  const call = threeState.camera.position.set.mock.lastCall as [number, number, number] | undefined
  if (call === undefined) throw new Error('the controls never placed the camera')
  return { x: call[0], z: call[2] }
}

/** Mounts the controls over a two-floor project; the spies are cleared before each test. */
function controlsHarness() {
  let env: TwoFloorEnvironment
  let root: ReturnType<TwoFloorEnvironment['buildRoot']>
  const callbacks = { onUserControl: vi.fn(), onWalkPose: vi.fn(), onOpenDoors: vi.fn() }
  const noOpenDoors = openPartsWith({})

  beforeEach(() => {
    Object.values(callbacks).forEach((spy) => spy.mockClear())
    env = twoFloorEnvironment('floor')
    root = env.buildRoot()
  })

  afterEach(() => {
    cleanup()
    frameSubscribers.clear()
  })

  function controlsProps(overrides: Partial<ControlsProps> = {}): ControlsProps {
    return {
      enabled: true,
      aimGuide: false,
      root,
      savedWalkPose: POSE_IN_THE_OPEN,
      storedOpenDoorIds: noOpenDoors,
      ...callbacks,
      ...overrides,
    }
  }

  function renderControls(overrides: Partial<ControlsProps> = {}) {
    const view = render(<WalkCameraControls {...controlsProps(overrides)} />, {
      wrapper: env.wrapper,
    })
    const showWith = (next: Partial<ControlsProps>) => {
      view.rerender(<WalkCameraControls {...controlsProps({ ...overrides, ...next })} />)
    }
    invalidate.mockClear()
    threeState.camera.position.set.mockClear()
    return { ...view, showWith }
  }

  return { renderControls, doorAId: () => env.doorAId }
}

describe('WalkCameraControls frame requests', () => {
  const { renderControls, doorAId } = controlsHarness()

  it('asks for a frame when a walk key goes down', () => {
    renderControls()

    pressKey('keydown', 'KeyW')

    expect(invalidate).toHaveBeenCalled()
  })

  it('keeps asking for a frame on every frame while a walk key is held', () => {
    renderControls()
    pressKey('keydown', 'KeyW')

    expect([
      drawnFrameRequestsAnother(),
      drawnFrameRequestsAnother(),
      drawnFrameRequestsAnother(),
    ]).toEqual([true, true, true])
  })

  it('stops asking for frames once the walk key is released and the walk has settled', () => {
    renderControls()
    pressKey('keydown', 'KeyW')
    expect(drawnFrameRequestsAnother()).toBe(true)

    pressKey('keyup', 'KeyW')
    drawFrame(SMALL_FRAME_S)

    expect(drawnFrameRequestsAnother()).toBe(false)
  })

  it('keeps asking for frames while a toggled door swings, then stops', () => {
    const { showWith } = renderControls({ enabled: false })
    showWith({ storedOpenDoorIds: openPartsWith({ [doorAId()]: ['primary'] }) })

    expect(invalidate).toHaveBeenCalled()
    expect(drawnFrameRequestsAnother()).toBe(true)

    let settledAfter = 0
    while (drawnFrameRequestsAnother() && settledAfter < FRAME_CAP) settledAfter += 1

    expect(settledAfter).toBeLessThan(FRAME_CAP)
    expect(drawnFrameRequestsAnother()).toBe(false)
  })

  it('moves the walker no further than the clamped frame step on one long frame', () => {
    renderControls()
    pressKey('keydown', 'KeyW')
    threeState.camera.position.set.mockClear()

    drawFrame(HUGE_FRAME_S)

    const moved = Math.hypot(
      lastCameraPosition().x - POSE_IN_THE_OPEN.position.x,
      lastCameraPosition().z - POSE_IN_THE_OPEN.position.z,
    )
    expect(moved).toBeLessThanOrEqual(WALK_SPEED_MM_PER_S * MAX_FRAME_STEP_S)
    expect(moved).toBeGreaterThan(0)
  })

  it('swings a door no faster on one long frame than on a frame of the capped step', () => {
    const framesToSwing = (delta: number): number => {
      const { showWith, unmount } = renderControls({ enabled: false })
      showWith({ storedOpenDoorIds: openPartsWith({ [doorAId()]: ['primary'] }) })
      let frames = 0
      while (drawnFrameRequestsAnother(delta) && frames < FRAME_CAP) frames += 1
      unmount()
      return frames
    }

    expect(framesToSwing(HUGE_FRAME_S)).toBeGreaterThanOrEqual(framesToSwing(MAX_FRAME_STEP_S))
  })
})

describe('WalkCameraControls view-change frame requests', () => {
  const { renderControls } = controlsHarness()

  it('asks for a frame when pointer look moves the view while the pointer is locked', () => {
    const canvas = threeState.gl.domElement
    document.body.append(canvas)
    Object.defineProperty(document, 'pointerLockElement', { value: canvas, configurable: true })
    try {
      renderControls()

      act(() => {
        canvas.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, movementX: 4 }))
      })

      expect(invalidate).toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(document, 'pointerLockElement')
      canvas.remove()
    }
  })

  it('asks for a frame when walk mode is entered', () => {
    const { showWith } = renderControls({ enabled: false })

    showWith({ enabled: true })

    expect(invalidate).toHaveBeenCalled()
  })

  it('asks for a frame when walk mode is left', () => {
    const { showWith } = renderControls({ enabled: true })

    showWith({ enabled: false })

    expect(invalidate).toHaveBeenCalled()
  })

  it('asks for a frame when the aim guide is switched on', () => {
    const { showWith } = renderControls({ aimGuide: false })

    showWith({ aimGuide: true })

    expect(invalidate).toHaveBeenCalled()
  })

  it('asks for a frame when the aim guide is switched off', () => {
    const { showWith } = renderControls({ aimGuide: true })

    showWith({ aimGuide: false })

    expect(invalidate).toHaveBeenCalled()
  })

  it('stops asking for frames when the window loses focus while a walk key is held', () => {
    renderControls()
    pressKey('keydown', 'KeyW')

    act(() => {
      window.dispatchEvent(new Event('blur'))
    })
    drawFrame(SMALL_FRAME_S)

    expect(drawnFrameRequestsAnother()).toBe(false)
  })
})
