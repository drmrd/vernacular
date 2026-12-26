import { cleanup, render } from '@testing-library/react'
import { StrictMode, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Vector3 } from '../../core'
import { OrbitCameraControls } from './orbit-camera-controls'
import {
  AIMED_PIVOT,
  fakeController,
  type FakeController,
} from './orbit-camera-controls-test-support'

const CAMERA_POSITION: Vector3 = { x: 4000, y: 3000, z: 9000 }
const SAVED_TARGET: Vector3 = { x: -700, y: 1100, z: -2500 }
const PANNED_TARGET: Vector3 = { x: 2600, y: 900, z: -400 }

const collaborators = vi.hoisted(() => ({
  threeState: {
    // Must match CAMERA_POSITION: vi.hoisted cannot read a top-level constant.
    camera: { position: { x: 4000, y: 3000, z: 9000 } },
    gl: { domElement: document.createElement('div') },
    invalidate: () => {},
  } as Record<string, unknown>,
  controllers: [] as FakeController[],
}))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

vi.mock('../../engine', () => ({
  createOrbitController: () => {
    const fake = fakeController()
    collaborators.controllers.push(fake)
    return fake
  },
}))

type ControlsProps = ComponentProps<typeof OrbitCameraControls>

// One set of props per test, so that only `enabled` changes between renders, as when a walk
// starts or ends.
function walkingPane() {
  const onLeave: Mock<ControlsProps['onLeave']> = vi.fn()
  const props = {
    initialTarget: SAVED_TARGET,
    target: SAVED_TARGET,
    onUserControl: vi.fn(),
    onLeave,
  }
  const controls = (enabled: boolean) => <OrbitCameraControls {...props} enabled={enabled} />
  return { controls, onLeave }
}

const latestController = (): FakeController => {
  const controller = collaborators.controllers.at(-1)
  if (controller === undefined) throw new Error('the wrapper built no controller')
  return controller
}

const timesAimedAhead = (): number =>
  collaborators.controllers.reduce(
    (total, controller) => total + controller.aimAhead.mock.calls.length,
    0,
  )

// A new camera makes the wrapper build another controller.
function rerenderWithNewCamera(rerender: () => void): void {
  const originalCamera = collaborators.threeState['camera']

  collaborators.threeState['camera'] = { position: { ...CAMERA_POSITION } }
  try {
    rerender()
  } finally {
    collaborators.threeState['camera'] = originalCamera
  }
}

function rebuildDuringWalk(): void {
  const { controls } = walkingPane()
  const { rerender } = render(controls(false))

  rerenderWithNewCamera(() => rerender(controls(false)))
}

describe('OrbitCameraControls around a walk', () => {
  beforeEach(() => {
    collaborators.controllers.length = 0
  })

  afterEach(cleanup)

  it('aims the pivot ahead once when the walk ends, and leaves it there', () => {
    const { controls } = walkingPane()
    const { rerender } = render(controls(true))
    rerender(controls(false))

    rerender(controls(true))

    expect(timesAimedAhead()).toBe(1)
    expect(latestController().getTarget()).toEqual(AIMED_PIVOT)
  })

  it('keeps its pivot when a walk starts', () => {
    const { controls } = walkingPane()
    const { rerender } = render(controls(true))

    rerender(controls(false))

    expect(timesAimedAhead()).toBe(0)
    expect(latestController().getTarget()).toEqual(SAVED_TARGET)
  })

  it('keeps the saved pivot on a first mount in orbit mode, also in strict mode', () => {
    const { controls } = walkingPane()

    render(<StrictMode>{controls(true)}</StrictMode>)

    expect(timesAimedAhead()).toBe(0)
    expect(latestController().getTarget()).toEqual(SAVED_TARGET)
  })

  it('reports the pivot ahead of the walker when the pane closes during a walk', () => {
    const { controls, onLeave } = walkingPane()
    const { rerender, unmount } = render(controls(true))
    rerender(controls(false))

    unmount()

    expect(onLeave).toHaveBeenLastCalledWith({
      position: CAMERA_POSITION,
      orbitTarget: AIMED_PIVOT,
    })
  })

  it('reports the pivot the controls held when the pane closes in orbit mode', () => {
    const { controls, onLeave } = walkingPane()
    const { unmount } = render(controls(true))
    latestController().pivot = PANNED_TARGET

    unmount()

    expect(onLeave).toHaveBeenLastCalledWith({
      position: CAMERA_POSITION,
      orbitTarget: PANNED_TARGET,
    })
  })

  it('starts a controller that is built again during a walk on the pivot ahead', () => {
    rebuildDuringWalk()

    expect(collaborators.controllers).toHaveLength(2)
    expect(latestController().getTarget()).toEqual(AIMED_PIVOT)
  })

  it('parks a controller that is built again during a walk', () => {
    rebuildDuringWalk()

    expect(collaborators.controllers).toHaveLength(2)
    expect(latestController().setEnabled).toHaveBeenLastCalledWith(false)
  })

  it('keeps a controller that is built again after a walk enabled', () => {
    const { controls } = walkingPane()
    const { rerender } = render(controls(false))
    rerender(controls(true))

    rerenderWithNewCamera(() => rerender(controls(true)))

    expect(collaborators.controllers).toHaveLength(2)
    expect(latestController().setEnabled).toHaveBeenLastCalledWith(true)
  })
})
