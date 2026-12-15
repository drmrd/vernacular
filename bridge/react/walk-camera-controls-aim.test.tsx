import { act, cleanup, render } from '@testing-library/react'
import type { ComponentProps } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { WalkState } from '../../core'
import { openPartsWith } from '../open-parts-test-support'
import {
  FLOOR_B_ID,
  twoFloorEnvironment,
  type TwoFloorEnvironment,
} from './use-opening-motion-floors-test-support'
import { WalkCameraControls } from './walk-camera-controls'
import { drawFrame, frameSubscribers, threeState } from './walk-frame-fiber-test-support'

vi.mock('@react-three/fiber', async () =>
  (await import('./walk-frame-fiber-test-support')).fiberStandIn(),
)

interface DrawnOutline {
  name: string
  children: {
    geometry: { getAttribute(name: string): { array: ArrayLike<number> }; dispose(): void }
  }[]
}

type ControlsProps = ComponentProps<typeof WalkCameraControls>

// 1000 millimeters in front of the door of either floor, facing it.
const POSE_BEFORE_DOOR: WalkState = {
  position: { x: 2000, y: 1700, z: 1000 },
  yaw: 0,
  pitch: 0,
}
const FLOOR_B_ELEVATION_MM = 3000

function outlineGroup(): DrawnOutline {
  const call = threeState.scene.add.mock.calls[0] as [DrawnOutline] | undefined
  if (call === undefined) throw new Error('the controls added no outline group to the scene')
  return call[0]
}

function lowestHeight(group: DrawnOutline): number {
  const corners = Array.from(group.children[0]?.geometry.getAttribute('position').array ?? [])
  return Math.min(...corners.filter((_value, index) => index % 3 === 1))
}

describe('WalkCameraControls aim outline', () => {
  let env: TwoFloorEnvironment
  let root: ReturnType<TwoFloorEnvironment['buildRoot']>

  beforeEach(() => {
    env = twoFloorEnvironment('floor')
    root = env.buildRoot()
    threeState.scene.add.mockClear()
    threeState.scene.remove.mockClear()
  })

  afterEach(() => {
    cleanup()
    frameSubscribers.clear()
  })

  function controlsProps(overrides: Partial<ControlsProps> = {}): ControlsProps {
    return {
      enabled: true,
      aimGuide: true,
      onUserControl: vi.fn(),
      root,
      savedWalkPose: POSE_BEFORE_DOOR,
      onWalkPose: vi.fn(),
      storedOpenDoorIds: openPartsWith({}),
      onOpenDoors: vi.fn(),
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
    return { ...view, showWith }
  }

  it('adds its outline group to the scene and takes it away on unmount', () => {
    const { unmount } = renderControls()
    drawFrame()
    const disposeGeometry = vi.spyOn(outlineGroup().children[0]!.geometry, 'dispose')

    expect(threeState.scene.add).toHaveBeenCalledTimes(1)
    expect(outlineGroup().name).toBe('aim-outline')
    expect(threeState.scene.remove).not.toHaveBeenCalled()

    unmount()

    expect(disposeGeometry).toHaveBeenCalledTimes(1)
    expect(threeState.scene.remove).toHaveBeenCalledTimes(1)
    expect(threeState.scene.remove).toHaveBeenCalledWith(outlineGroup())
  })

  it('outlines the door in reach after a drawn frame', () => {
    renderControls()

    drawFrame()

    expect(outlineGroup().children).toHaveLength(1)
    expect(lowestHeight(outlineGroup())).toBe(0)
  })

  it('shows no outline while the aim guide is off', () => {
    const onWalkPose = vi.fn()
    const { showWith } = renderControls({
      onWalkPose,
      onUserControl: vi.fn(),
      onOpenDoors: vi.fn(),
      storedOpenDoorIds: openPartsWith({}),
    })
    drawFrame()

    showWith({ aimGuide: false })
    drawFrame()

    expect(outlineGroup().children).toHaveLength(0)
    expect(onWalkPose).not.toHaveBeenCalled()

    showWith({ aimGuide: true })
    drawFrame()

    expect(outlineGroup().children).toHaveLength(1)
  })

  it('shows no outline outside walk mode', () => {
    const { showWith } = renderControls()
    drawFrame()
    expect(outlineGroup().children).toHaveLength(1)

    showWith({ enabled: false })
    drawFrame()

    expect(outlineGroup().children).toHaveLength(0)
  })

  it('shows no outline when the walker faces away', () => {
    renderControls({ savedWalkPose: { ...POSE_BEFORE_DOOR, yaw: Math.PI } })

    drawFrame()

    expect(outlineGroup().children).toHaveLength(0)
  })

  it("outlines the door of the active floor at that floor's height", () => {
    renderControls()

    act(() => {
      env.activeFloor.setActiveFloorId(FLOOR_B_ID)
    })
    drawFrame()

    expect(outlineGroup().children).toHaveLength(1)
    expect(lowestHeight(outlineGroup())).toBe(FLOOR_B_ELEVATION_MM)
  })
})
