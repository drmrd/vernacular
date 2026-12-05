import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { entryPose, withDepthRangeOf, type Bounds3, type CameraPose } from '../../core'
import { cameraViewport } from './fit-camera'
import type { FramingBoxes } from './framed-scene'
import { PresetCamera } from './scene-camera-effects'
import { SceneNavToolbar } from './scene-nav-toolbar'

const collaborators = vi.hoisted(() => ({
  threeState: {} as Record<string, unknown>,
}))

// The 3D library's hooks are the only collaborator: a fixed camera and viewport let the test
// read the pose the preset reports without a canvas or a GPU.
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

afterEach(cleanup)

const VIEWPORT = { width: 800, height: 400 }
const FRAMING: Bounds3 = { min: { x: 0, y: 0, z: 0 }, max: { x: 10000, y: 3000, z: 8000 } }
const DRAWN: Bounds3 = {
  min: { x: -2000, y: -3000, z: -2000 },
  max: { x: 12000, y: 3000, z: 10000 },
}
const BOXES: FramingBoxes = { framingBounds: FRAMING, bounds: DRAWN }
const FRONT = { x: 0, y: -1 }
const SIDE = 'left' as const

function makeCamera() {
  return {
    fov: 50,
    near: 0,
    far: 0,
    position: { set: vi.fn() },
    up: { set: vi.fn() },
    lookAt: vi.fn(),
    updateProjectionMatrix: vi.fn(),
  }
}

function appliedPoseOfEntranceRequest(): CameraPose {
  const camera = makeCamera()
  collaborators.threeState = { camera, size: VIEWPORT }
  const onApplied = vi.fn<(pose: CameraPose) => void>()
  render(
    <PresetCamera
      request={{ preset: 'entrance', nonce: 1 }}
      boxes={BOXES}
      doorway={null}
      front={FRONT}
      side={SIDE}
      onApplied={onApplied}
    />,
  )
  expect(onApplied).toHaveBeenCalledTimes(1)
  return onApplied.mock.calls[0]![0]
}

const toolbarProps = {
  onModeChange: vi.fn(),
  onReset: vi.fn(),
  colorTemperatureK: 6500,
  onColorTemperatureChange: vi.fn(),
  doorway: { name: 'single swing door', selected: false },
}

function expectEntranceBesideDoorwayWithTelltaleTooltips(): void {
  const onPreset = vi.fn()
  render(<SceneNavToolbar {...toolbarProps} mode="orbit" onPreset={onPreset} />)
  const buttons = screen.getAllByRole('button')
  const entrance = screen.getByRole('button', { name: 'Entrance' })
  const doorway = screen.getByRole('button', { name: 'Doorway' })

  expect(Math.abs(buttons.indexOf(entrance) - buttons.indexOf(doorway))).toBe(1)
  expect(entrance.getAttribute('title')).toMatch(/front/i)
  expect(entrance.getAttribute('title')).toMatch(/from outside/i)
  expect(doorway.getAttribute('title')).toMatch(/stands in .*door.* looks in/i)
  fireEvent.click(entrance)
  expect(onPreset).toHaveBeenCalledWith('entrance')
}

function expectEntranceInertInWalkMode(): void {
  cleanup()
  render(<SceneNavToolbar {...toolbarProps} mode="walk" />)
  const entrance = screen.getByRole('button', { name: 'Entrance' })

  expect(entrance).toHaveAttribute('aria-disabled', 'true')
  expect(entrance.getAttribute('title')).toMatch(/orbit camera/i)
}

it('offers an Entrance preset beside Doorway, with tooltips that tell them apart, and applies the entry pose', () => {
  expectEntranceBesideDoorwayWithTelltaleTooltips()
  expectEntranceInertInWalkMode()

  const viewport = cameraViewport(makeCamera(), VIEWPORT)
  const expected = withDepthRangeOf(entryPose(FRAMING, FRONT, SIDE, viewport), DRAWN)
  expect(appliedPoseOfEntranceRequest()).toEqual(expected)
})
