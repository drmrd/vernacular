import { cleanup, render } from '@testing-library/react'
import { StrictMode, type ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import type { Vector3 } from '../../core'
import { OrbitCameraControls } from './orbit-camera-controls'

interface FakeController {
  pivot: Vector3
  setTarget: Mock<(target: Vector3) => void>
  getTarget: () => Vector3
  setEnabled: Mock<(enabled: boolean) => void>
  update: Mock<() => void>
  onChange: Mock<(listener: () => void) => () => void>
  changeListeners: Array<() => void>
  unsubscribe: Mock<() => void>
  dispose: Mock<() => void>
}

const CAMERA_POSITION: Vector3 = { x: 4000, y: 3000, z: 9000 }
const FRAMED_TARGET: Vector3 = { x: 2000, y: 1200, z: -1500 }
const PANNED_TARGET: Vector3 = { x: 2600, y: 900, z: -400 }
const SAVED_TARGET: Vector3 = { x: -700, y: 1100, z: -2500 }
const PRESET_TARGET: Vector3 = { x: 300, y: 50, z: 800 }

// The 3D library's hooks and the engine's controller are the collaborators of the wrapper.
// A fake controller that remembers its pivot lets each test read where the wrapper put it
// without a canvas or a GPU.
const collaborators = vi.hoisted(() => ({
  threeState: {
    // Must match CAMERA_POSITION: vi.hoisted cannot read a top-level constant.
    camera: { position: { x: 4000, y: 3000, z: 9000 } },
    gl: { domElement: document.createElement('div') },
    invalidate: vi.fn(),
  } as Record<string, unknown> & { invalidate: Mock<() => void> },
  controllers: [] as FakeController[],
}))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

vi.mock('../../engine', () => ({
  createOrbitController: () => {
    const fake: FakeController = {
      pivot: { x: 0, y: 0, z: 0 },
      setTarget: vi.fn((target: Vector3) => {
        fake.pivot = { ...target }
      }),
      getTarget: () => ({ ...fake.pivot }),
      setEnabled: vi.fn(),
      update: vi.fn(),
      onChange: vi.fn((listener: () => void) => {
        fake.changeListeners.push(listener)
        return fake.unsubscribe
      }),
      changeListeners: [],
      unsubscribe: vi.fn(),
      dispose: vi.fn(),
    }
    collaborators.controllers.push(fake)
    return fake
  },
}))

type ControlsProps = ComponentProps<typeof OrbitCameraControls>

const controlsProps = (overrides: Partial<ControlsProps> = {}): ControlsProps => ({
  enabled: true,
  initialTarget: FRAMED_TARGET,
  target: FRAMED_TARGET,
  onUserControl: vi.fn(),
  onLeave: vi.fn(),
  ...overrides,
})

const latestController = (): FakeController => {
  const controller = collaborators.controllers.at(-1)
  if (controller === undefined) throw new Error('the wrapper built no controller')
  return controller
}

const canvasElement = (): HTMLElement => {
  const gl = collaborators.threeState['gl'] as { domElement: HTMLElement }
  return gl.domElement
}

const everyTargetSet = (): Vector3[] =>
  collaborators.controllers.flatMap((controller) =>
    controller.setTarget.mock.calls.map(([target]) => target),
  )

describe('OrbitCameraControls', () => {
  beforeEach(() => {
    collaborators.controllers.length = 0
    collaborators.threeState.invalidate.mockClear()
  })

  afterEach(cleanup)

  it('reports where the camera stood and the pivot it turned around when the pane unmounts', () => {
    const onLeave = vi.fn()
    const { unmount } = render(<OrbitCameraControls {...controlsProps({ onLeave })} />)
    latestController().pivot = PANNED_TARGET

    unmount()

    expect(onLeave).toHaveBeenLastCalledWith({
      position: CAMERA_POSITION,
      orbitTarget: PANNED_TARGET,
    })
  })

  it('starts on the saved pivot, not on the target the pane asks for, when it mounts again', () => {
    render(
      <StrictMode>
        <OrbitCameraControls
          {...controlsProps({ initialTarget: SAVED_TARGET, target: FRAMED_TARGET })}
        />
      </StrictMode>,
    )

    expect(latestController().getTarget()).toEqual(SAVED_TARGET)
    expect(everyTargetSet()).not.toContainEqual(FRAMED_TARGET)
  })

  it('moves to a new target when the target changes', () => {
    const { rerender } = render(<OrbitCameraControls {...controlsProps()} />)

    rerender(<OrbitCameraControls {...controlsProps({ target: PRESET_TARGET })} />)

    expect(latestController().getTarget()).toEqual(PRESET_TARGET)
  })

  it('keeps its own pivot while the target is null', () => {
    const { rerender } = render(<OrbitCameraControls {...controlsProps()} />)
    latestController().pivot = PANNED_TARGET

    rerender(<OrbitCameraControls {...controlsProps({ target: null })} />)

    expect(latestController().getTarget()).toEqual(PANNED_TARGET)
  })

  it('moves to a new target that arrives after a null target', () => {
    const { rerender } = render(<OrbitCameraControls {...controlsProps()} />)
    latestController().pivot = PANNED_TARGET
    rerender(<OrbitCameraControls {...controlsProps({ target: null })} />)

    rerender(<OrbitCameraControls {...controlsProps({ target: PRESET_TARGET })} />)

    expect(latestController().getTarget()).toEqual(PRESET_TARGET)
  })

  it('applies a target that returns after null again, also when it is the same object', () => {
    const { rerender } = render(<OrbitCameraControls {...controlsProps()} />)
    latestController().pivot = PANNED_TARGET
    rerender(<OrbitCameraControls {...controlsProps({ target: null })} />)

    rerender(<OrbitCameraControls {...controlsProps({ target: FRAMED_TARGET })} />)

    expect(latestController().getTarget()).toEqual(FRAMED_TARGET)
  })

  it('calls onUserControl when the user presses the pointer on the canvas', () => {
    const onUserControl = vi.fn()
    render(<OrbitCameraControls {...controlsProps({ onUserControl })} />)

    canvasElement().dispatchEvent(new Event('pointerdown'))

    expect(onUserControl).toHaveBeenCalledTimes(1)
  })

  it('calls onUserControl when the user turns the wheel on the canvas', () => {
    const onUserControl = vi.fn()
    render(<OrbitCameraControls {...controlsProps({ onUserControl })} />)

    canvasElement().dispatchEvent(new Event('wheel'))

    expect(onUserControl).toHaveBeenCalledTimes(1)
  })

  it('keeps its one controller and calls the newest onUserControl when the callback changes', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(
      <OrbitCameraControls {...controlsProps({ onUserControl: first })} />,
    )

    rerender(<OrbitCameraControls {...controlsProps({ onUserControl: second })} />)
    canvasElement().dispatchEvent(new Event('pointerdown'))

    expect(collaborators.controllers).toHaveLength(1)
    expect(second).toHaveBeenCalledTimes(1)
    expect(first).not.toHaveBeenCalled()
  })

  it('starts a controller that is built again inside one mount on the pivot the earlier one held', () => {
    const props = controlsProps({ initialTarget: SAVED_TARGET, target: null })
    const { rerender } = render(<OrbitCameraControls {...props} />)
    latestController().pivot = PANNED_TARGET
    const originalCamera = collaborators.threeState['camera']

    collaborators.threeState['camera'] = { position: { ...CAMERA_POSITION } }
    try {
      rerender(<OrbitCameraControls {...props} />)
    } finally {
      collaborators.threeState['camera'] = originalCamera
    }

    expect(collaborators.controllers).toHaveLength(2)
    expect(latestController().setTarget).toHaveBeenCalledWith(PANNED_TARGET)
  })

  it('asks for a redraw each time the controller reports that the camera moved', () => {
    render(<OrbitCameraControls {...controlsProps()} />)
    collaborators.threeState.invalidate.mockClear()

    latestController().changeListeners.forEach((listener) => listener())

    expect(collaborators.threeState.invalidate).toHaveBeenCalledTimes(1)
  })

  it('stops listening for camera moves when the pane unmounts', () => {
    const { unmount } = render(<OrbitCameraControls {...controlsProps()} />)
    const controller = latestController()
    expect(controller.unsubscribe).not.toHaveBeenCalled()

    unmount()

    expect(controller.unsubscribe).toHaveBeenCalled()
  })
})
