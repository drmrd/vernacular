import { act, cleanup, render } from '@testing-library/react'
import type { ComponentProps, ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { WalkState } from '../../core'
import { openPartsWith } from '../open-parts-test-support'
import { createScenePlacementStore } from '../scene-placement/scene-placement-store'
import { aPlacement } from '../scene-placement/scene-placement-test-support'
import { drawFrame, frameSubscribers, threeState } from './fiber-frame-test-support'
import { ScenePlacementProvider } from './scene-placement-context'
import {
  twoFloorEnvironment,
  type TwoFloorEnvironment,
} from './use-opening-motion-floors-test-support'
import { WalkCameraControls } from './walk-camera-controls'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

type ControlsProps = ComponentProps<typeof WalkCameraControls>

// Far from every wall of the two-floor project, facing the default heading.
const POSE_IN_THE_OPEN: WalkState = {
  position: { x: 2000, y: 1700, z: 10000 },
  yaw: 0,
  pitch: 0,
}
const FRAME_S = 0.05

const canvas = threeState.gl.domElement
const requestPointerLock = vi.fn()
const exitPointerLock = vi.fn()

function clickCanvas(): void {
  act(() => {
    canvas.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

function pressCanvas(): void {
  act(() => {
    canvas.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }))
  })
}

function holdPointerLock(): void {
  Object.defineProperty(document, 'pointerLockElement', { value: canvas, configurable: true })
}

function releasePointerLock(): void {
  Reflect.deleteProperty(document, 'pointerLockElement')
}

function lastCameraZ(): number {
  const call = threeState.camera.position.set.mock.lastCall as [number, number, number] | undefined
  if (call === undefined) throw new Error('the controls never placed the camera')
  return call[2]
}

describe('WalkCameraControls while a placement is held', () => {
  let env: TwoFloorEnvironment
  let root: ReturnType<TwoFloorEnvironment['buildRoot']>
  const callbacks = { onUserControl: vi.fn(), onWalkPose: vi.fn(), onOpenDoors: vi.fn() }

  beforeEach(() => {
    Object.values(callbacks).forEach((spy) => spy.mockClear())
    requestPointerLock.mockReset()
    exitPointerLock.mockReset()
    canvas.requestPointerLock = requestPointerLock
    document.exitPointerLock = exitPointerLock
    threeState.camera.position.set.mockClear()
    env = twoFloorEnvironment('floor')
    root = env.buildRoot()
  })

  afterEach(() => {
    cleanup()
    frameSubscribers.clear()
    releasePointerLock()
  })

  function mountControls(store = createScenePlacementStore()) {
    const props: ControlsProps = {
      enabled: true,
      aimGuide: false,
      root,
      savedWalkPose: POSE_IN_THE_OPEN,
      storedOpenDoorIds: openPartsWith({}),
      ...callbacks,
    }
    const Both = ({ children }: { children: ReactNode }) => (
      <ScenePlacementProvider store={store}>
        <env.wrapper>{children}</env.wrapper>
      </ScenePlacementProvider>
    )
    return { store, ...render(<WalkCameraControls {...props} />, { wrapper: Both }) }
  }

  it('captures the pointer on a click when no placement is held, as before', () => {
    mountControls()

    clickCanvas()

    expect(requestPointerLock).toHaveBeenCalledTimes(1)
  })

  it('does not capture the pointer on a click while a placement is held, so the pointer can aim', () => {
    const { store } = mountControls()
    store.set(aPlacement())

    clickCanvas()

    expect(requestPointerLock).not.toHaveBeenCalled()
  })

  it('does not capture the pointer when the placement was already held as the controls mounted', () => {
    const store = createScenePlacementStore()
    store.set(aPlacement())
    mountControls(store)

    clickCanvas()

    expect(requestPointerLock).not.toHaveBeenCalled()
  })

  it('does not capture the pointer on the click that places steps, when the placement ends between the press and the click', () => {
    const { store } = mountControls()
    store.set(aPlacement())
    pressCanvas()

    act(() => store.set(null))
    clickCanvas()

    expect(requestPointerLock).not.toHaveBeenCalled()
  })

  it('captures the pointer on the next press and click, after a click that placed steps and ended the placement', () => {
    const { store } = mountControls()
    store.set(aPlacement())
    pressCanvas()
    act(() => store.set(null))
    clickCanvas()
    requestPointerLock.mockClear()

    pressCanvas()
    clickCanvas()

    expect(requestPointerLock).toHaveBeenCalledTimes(1)
  })

  it('captures the pointer again on a click once the placement has ended', () => {
    const { store } = mountControls()
    store.set(aPlacement())
    store.set(null)

    clickCanvas()

    expect(requestPointerLock).toHaveBeenCalledTimes(1)
  })

  it('lets the pointer go when a placement starts while it is captured, and not otherwise', () => {
    const { store } = mountControls()
    act(() => store.set(aPlacement()))
    expect(exitPointerLock).not.toHaveBeenCalled()
    act(() => store.set(null))

    holdPointerLock()
    act(() => store.set(aPlacement()))

    expect(exitPointerLock).toHaveBeenCalledTimes(1)
  })

  it('keeps the walk session through a placement: the pose is not reported and the walker stays put', () => {
    const { store } = mountControls()
    callbacks.onUserControl.mockClear()

    act(() => store.set(aPlacement()))
    act(() => store.set(null))

    expect(callbacks.onWalkPose).not.toHaveBeenCalled()
    expect(callbacks.onUserControl).not.toHaveBeenCalled()
  })

  it('still walks with the keys while a placement is held', () => {
    const { store } = mountControls()
    act(() => store.set(aPlacement()))
    drawFrame(FRAME_S)
    const restingZ = lastCameraZ()

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
    })
    drawFrame(FRAME_S)

    expect(lastCameraZ()).not.toBeCloseTo(restingZ)
  })
})
