import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  linePath,
  type Bounds3,
  type EnvironmentState,
  type OpeningSceneNode,
  type PlanDirection,
  type Point,
  type RoomSceneNode,
  type Side,
  type Site,
  type WallSceneNode,
} from '../../core'
import { shadedSide } from '../../core/scene/entry-pose'
import type { EditorSession } from '../../session'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EditorSessionProvider } from './editor-session-provider'
import { EnvironmentSessionProvider } from './environment-session-provider'
import type { FramedScene } from '../../engine'
import { SceneCameraRig } from './scene-camera-rig'
import type { SceneNavigationState } from './use-scene-navigation'
import { sceneGraph, sceneNode } from '../../core/scene/scene-node-test-support'

const received = vi.hoisted(() => ({
  frame: [] as Array<{ front?: unknown; side?: unknown }>,
  preset: [] as Array<{ front?: unknown; side?: unknown }>,
  depth: [] as Array<{ bounds?: unknown; walking?: boolean }>,
  order: [] as string[],
}))

vi.mock('./scene-camera-effects', () => ({
  /* eslint-disable @typescript-eslint/naming-convention -- component exports keep their PascalCase names in module mocks */
  FrameCamera: (props: { front?: unknown; side?: unknown }) => {
    received.frame.push(props)
    return null
  },
  PresetCamera: (props: { front?: unknown; side?: unknown }) => {
    received.preset.push(props)
    received.order.push('preset')
    return null
  },
  /* eslint-enable @typescript-eslint/naming-convention */
}))

vi.mock('./scene-depth-range', () => ({
  // eslint-disable-next-line @typescript-eslint/naming-convention -- component export keeps its PascalCase name in a module mock
  SceneDepthRange: (props: { bounds?: unknown; walking?: boolean }) => {
    received.depth.push(props)
    received.order.push('depth')
    return null
  },
}))

// The controls read the live canvas, which jsdom cannot mount, and are not under test here.
vi.mock('./orbit-camera-controls', () => ({
  // eslint-disable-next-line @typescript-eslint/naming-convention -- component export keeps its PascalCase name in a module mock
  OrbitCameraControls: () => null,
}))
vi.mock('./walk-camera-controls', () => ({
  // eslint-disable-next-line @typescript-eslint/naming-convention -- component export keeps its PascalCase name in a module mock
  WalkCameraControls: () => {
    received.order.push('walk')
    return null
  },
}))

afterEach(cleanup)
beforeEach(() => {
  received.frame.length = 0
  received.preset.length = 0
  received.depth.length = 0
  received.order.length = 0
})

const GROUND_FLOOR = 'ground'
const WALL_THICKNESS = 200
const ROOM_SIZE = 4000
const DOOR_WIDTH = 900
const DOOR_HEIGHT = 2032
const TEN_THIRTY = 630

const SOUTH_WEST: Point = { x: 0, y: 0 }
const SOUTH_EAST: Point = { x: ROOM_SIZE, y: 0 }
const NORTH_EAST: Point = { x: ROOM_SIZE, y: ROOM_SIZE }
const NORTH_WEST: Point = { x: 0, y: ROOM_SIZE }
const ROOM_RING = [SOUTH_WEST, SOUTH_EAST, NORTH_EAST, NORTH_WEST]

const NORTH_UP: Site = { northBearing: 0 }
const FRONT_NORTH: PlanDirection = { x: 0, y: 1 }

const ROOM: RoomSceneNode = sceneNode<RoomSceneNode>({
  id: 'room:parlor',
  kind: 'room',
  floorId: GROUND_FLOOR,
  polygon: ROOM_RING,
  clearPolygon: ROOM_RING,
  area: 1,
})

const NORTH_WALL: WallSceneNode = sceneNode<WallSceneNode>({
  id: 'wall:north',
  kind: 'wall',
  floorId: GROUND_FLOOR,
  path: linePath(NORTH_WEST, NORTH_EAST),
  thickness: WALL_THICKNESS,
})

const NORTH_DOOR: OpeningSceneNode = sceneNode<OpeningSceneNode>({
  id: 'opening:door',
  kind: 'opening',
  floorId: GROUND_FLOOR,
  type: 'single-swing-door',
  center: { x: ROOM_SIZE / 2, y: ROOM_SIZE },
  along: { x: 1, y: 0 },
  normal: { x: 0, y: -1 },
  width: DOOR_WIDTH,
  height: DOOR_HEIGHT,
  sillHeight: 0,
  hostThickness: WALL_THICKNESS,
  orientation: { hinge: 'start', facing: 'positive' },
  hostWallId: 'north',
})

const GRAPH_WITH_NORTH_DOOR = sceneGraph({
  nodes: [],
  walls: [NORTH_WALL],
  rooms: [ROOM],
  underlays: [],
  openings: [NORTH_DOOR],
  dimensions: [],
  stairs: [],
  furniture: [],
})

const OPENING_LIGHT: EnvironmentState = {
  style: 'drafting',
  observedAt: { date: '2026-03-20', minutesSinceMidnight: TEN_THIRTY },
  cloudCover: 0.2,
  colorCheck: false,
}

const session = {
  getSceneGraph: () => GRAPH_WITH_NORTH_DOOR,
  getProject: () => ({ site: NORTH_UP }),
  subscribe: () => () => {},
} as unknown as EditorSession

const POSE = {
  position: { x: 0, y: 0, z: 0 },
  target: { x: 0, y: 0, z: 0 },
  near: 1,
  far: 2,
}

const NAV = {
  mode: 'orbit',
  userControlled: false,
  presetRequest: null,
  presetPose: null,
  savedCamera: null,
  openDoorIds: [],
  walkPose: null,
  aimGuide: null,
  notePresetApplied: () => {},
  markUserControlled: () => {},
  noteCameraLeft: () => {},
  noteWalkPose: () => {},
  noteOpenDoors: () => {},
} as unknown as SceneNavigationState

const ACTIVE_FLOOR: Bounds3 = {
  min: { x: 0, y: 3000, z: 0 },
  max: { x: ROOM_SIZE, y: 5700, z: ROOM_SIZE },
}
const EVERYTHING_DRAWN: Bounds3 = { min: { x: 0, y: 0, z: 0 }, max: ACTIVE_FLOOR.max }

const FRAMED = {
  root: {},
  pose: POSE,
  framingBounds: ACTIVE_FLOOR,
  bounds: EVERYTHING_DRAWN,
} as unknown as FramedScene

function renderRig(nav: SceneNavigationState = NAV): void {
  render(
    <EditorSessionProvider session={session}>
      <EnvironmentSessionProvider store={createEnvironmentSessionStore(OPENING_LIGHT)}>
        <SceneCameraRig nav={nav} framed={FRAMED} doorway={null} />
      </EnvironmentSessionProvider>
    </EditorSessionProvider>,
  )
}

// Compared per component: the front derived from a negated wall normal can carry a signed zero.
function expectFrontNorth(front: unknown): void {
  const direction = front as PlanDirection | undefined
  expect(direction?.x).toBeCloseTo(FRONT_NORTH.x)
  expect(direction?.y).toBeCloseTo(FRONT_NORTH.y)
}

describe('the scene camera rig', () => {
  const expectedSide: Side = shadedSide({
    site: NORTH_UP,
    front: FRONT_NORTH,
    light: OPENING_LIGHT,
  })

  it('frames the first view from the project front and the entry side', () => {
    renderRig()

    const props = received.frame.at(-1)
    expectFrontNorth(props?.front)
    expect(props?.side).toBe(expectedSide)
  })

  it('snaps the Entrance preset from the project front and the entry side', () => {
    renderRig()

    const props = received.preset.at(-1)
    expectFrontNorth(props?.front)
    expect(props?.side).toBe(expectedSide)
  })
})

describe('the depth range of the scene camera rig', () => {
  it('covers the box of everything drawn, not only the framed floor', () => {
    renderRig()

    expect(received.depth.at(-1)?.bounds).toBe(EVERYTHING_DRAWN)
  })

  it('is not told of a walk while the user orbits', () => {
    renderRig()

    expect(received.depth.at(-1)?.walking).toBe(false)
  })

  it('is told of a walk in walk mode', () => {
    renderRig({ ...NAV, mode: 'walk' })

    expect(received.depth.at(-1)?.walking).toBe(true)
  })

  it('is set after a preset pose, so the walk planes outlast a preset request', () => {
    renderRig()

    expect(received.order.lastIndexOf('depth')).toBeGreaterThan(
      received.order.lastIndexOf('preset'),
    )
  })

  it('is set after the walk controls, so it sees the walk step of the same frame', () => {
    renderRig({ ...NAV, mode: 'walk' })

    expect(received.order).toContain('walk')
    expect(received.order.lastIndexOf('depth')).toBeGreaterThan(received.order.lastIndexOf('walk'))
  })
})
