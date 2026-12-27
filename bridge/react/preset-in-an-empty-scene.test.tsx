import { act, cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi, type Mock } from 'vitest'
import {
  entryPose,
  withDepthRangeOf,
  type Bounds3,
  type CameraPose,
  type OpeningSceneNode,
  type PlanDirection,
} from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import type { FramingBoxes } from '../../engine'
import { cameraViewport } from './fit-camera'
import {
  FrameCamera,
  PresetCamera,
  type DoorwayStand,
  type PresetRequest,
} from './scene-camera-effects'
import { useSceneNavigation, type SceneNavigationState } from './use-scene-navigation'

type Vec3Recorder = Mock<(x: number, y: number, z: number) => void>

const collaborators = vi.hoisted(() => ({
  threeState: {} as Record<string, unknown>,
}))

// The 3D library's hooks are the only collaborator: a recording camera and a fixed viewport
// let each test read where the components put the camera without a canvas or a GPU.
vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: Record<string, unknown>) => unknown) =>
    select(collaborators.threeState),
}))

const SIZE = { width: 800, height: 400 }
const PRECISION = 5

const PRESETS: PresetRequest['preset'][] = [
  'top',
  'north',
  'south',
  'east',
  'west',
  'entrance',
  'doorway',
]

const HOUSE_BOX: Bounds3 = { min: { x: 0, y: 0, z: 0 }, max: { x: 10000, y: 2700, z: 8000 } }
const WIDER_BOX: Bounds3 = { min: { x: 0, y: 0, z: 0 }, max: { x: 14000, y: 2700, z: 8000 } }
const SOUTH_FRONT: PlanDirection = { x: 0, y: -1 }

const FRONT_DOOR: DoorwayStand = {
  opening: sceneNode<OpeningSceneNode>({
    id: 'front-door',
    kind: 'opening',
    floorId: 'floor-1',
    type: 'door',
    center: { x: 2000, y: 0 },
    along: { x: 1, y: 0 },
    normal: { x: 0, y: -1 },
    width: 900,
    height: 2032,
    sillHeight: 0,
    hostThickness: 150,
    orientation: { hinge: 'start', facing: 'positive' },
  }),
  floorElevationMm: 0,
}

interface Scene {
  boxes: FramingBoxes
  doorway: DoorwayStand | null
  front: PlanDirection | undefined
}

const EMPTY: Scene = {
  boxes: { framingBounds: null, bounds: null },
  doorway: null,
  front: undefined,
}
const HOUSE: Scene = {
  boxes: { framingBounds: HOUSE_BOX, bounds: HOUSE_BOX },
  doorway: FRONT_DOOR,
  front: SOUTH_FRONT,
}
const HOUSE_WITH_NO_FRONT: Scene = { ...HOUSE, front: undefined }
const WIDER_BOXES: FramingBoxes = { framingBounds: WIDER_BOX, bounds: WIDER_BOX }

function installRecordingCamera() {
  const camera = {
    fov: 75,
    near: 0,
    far: 0,
    position: { set: vi.fn() as Vec3Recorder },
    up: { set: vi.fn() as Vec3Recorder },
    lookAt: vi.fn() as Vec3Recorder,
    updateProjectionMatrix: vi.fn(),
  }
  collaborators.threeState = { camera, size: SIZE, invalidate: vi.fn() }
  return camera
}

/** The framing and the preset camera under the real navigation state, in the order of the rig. */
function renderPane(first: Scene) {
  let latest: SceneNavigationState | undefined
  function Pane({ scene }: { scene: Scene }) {
    const nav = useSceneNavigation()
    latest = nav
    const { boxes, doorway, front } = scene
    return (
      <>
        <FrameCamera boxes={boxes} active={!nav.userControlled} front={front} side="left" />
        <PresetCamera
          request={nav.presetRequest}
          boxes={boxes}
          doorway={doorway}
          onApplied={nav.notePresetApplied}
          front={front}
          side="left"
        />
      </>
    )
  }
  const { rerender } = render(<Pane scene={first} />)
  const nav = (): SceneNavigationState => {
    if (latest === undefined) throw new Error('the pane has not rendered')
    return latest
  }
  return {
    nav,
    press: (preset: PresetRequest['preset']) => act(() => nav().applyPreset(preset)),
    show: (scene: Scene) => rerender(<Pane scene={scene} />),
  }
}

function expectCameraAt(camera: ReturnType<typeof installRecordingCamera>, pose: CameraPose): void {
  const { position, target } = pose
  const placed = camera.position.set.mock.calls.at(-1)
  const aimed = camera.lookAt.mock.calls.at(-1)
  for (const [index, axis] of (['x', 'y', 'z'] as const).entries()) {
    expect(placed?.[index]).toBeCloseTo(position[axis], PRECISION)
    expect(aimed?.[index]).toBeCloseTo(target[axis], PRECISION)
  }
}

function framedPoseOfTheHouse(): CameraPose {
  const viewport = cameraViewport(installRecordingCamera(), SIZE)
  return withDepthRangeOf(entryPose(HOUSE_BOX, SOUTH_FRONT, 'left', viewport), HOUSE_BOX)
}

afterEach(cleanup)

describe('a preset pressed in an empty scene', () => {
  it.each(PRESETS)(
    'leaves the framing on after %s, so the house drawn later is framed and not the old request',
    (preset) => {
      const framed = framedPoseOfTheHouse()
      const camera = installRecordingCamera()
      const pane = renderPane(EMPTY)
      camera.position.set.mockClear()

      pane.press(preset)
      expect(pane.nav().userControlled).toBe(false)
      pane.show(HOUSE)

      expect(camera.position.set).toHaveBeenCalledTimes(1)
      expectCameraAt(camera, framed)
      expect(pane.nav().presetPose).toBeNull()
    },
  )
})

describe('a preset pressed with a house in the scene', () => {
  it.each(PRESETS)(
    'takes the camera to the %s pose and keeps it there when the house is redrawn',
    (preset) => {
      const camera = installRecordingCamera()
      const pane = renderPane(HOUSE)

      pane.press(preset)

      const applied = pane.nav().presetPose
      if (applied === null) throw new Error('the preset has applied no pose')
      expect(pane.nav().userControlled).toBe(true)
      expectCameraAt(camera, applied)

      camera.position.set.mockClear()
      pane.show({ ...HOUSE, boxes: WIDER_BOXES })

      expect(camera.position.set).not.toHaveBeenCalled()
    },
  )
})

describe('a preset with no pose', () => {
  it.each([
    { preset: 'top' as const, where: 'an empty scene', scene: EMPTY },
    { preset: 'entrance' as const, where: 'a house with no front', scene: HOUSE_WITH_NO_FRONT },
  ])(
    'leaves a steered camera where it is after $preset in $where, and still steered',
    ({ preset, scene }) => {
      const camera = installRecordingCamera()
      const pane = renderPane(scene)
      act(() => pane.nav().markUserControlled())
      camera.position.set.mockClear()

      pane.press(preset)

      expect(camera.position.set).not.toHaveBeenCalled()
      expect(pane.nav().userControlled).toBe(true)
      expect(pane.nav().presetPose).toBeNull()
    },
  )

  it('leaves the framing on after Entrance on a house with no front', () => {
    const camera = installRecordingCamera()
    const pane = renderPane(HOUSE_WITH_NO_FRONT)
    camera.position.set.mockClear()

    pane.press('entrance')
    expect(pane.nav().userControlled).toBe(false)
    pane.show({ ...HOUSE_WITH_NO_FRONT, boxes: WIDER_BOXES })

    expect(camera.position.set).toHaveBeenCalledTimes(1)
  })
})
