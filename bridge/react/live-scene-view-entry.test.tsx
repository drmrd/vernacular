/* eslint-disable @typescript-eslint/naming-convention -- component exports keep their PascalCase names in module mocks */
import type { ReactNode } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  linePath,
  type EnvironmentState,
  type OpeningSceneNode,
  type PlanDirection,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type Side,
  type Site,
  type WallSceneNode,
} from '../../core'
import { shadedSide } from '../../core/scene/entry-pose'
import type { EditorSession } from '../../session'
import { createEnvironmentSessionStore } from '../environment/environment-session-store'
import { EditorSessionProvider } from './editor-session-provider'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { LiveSceneView } from './live-scene-view'

const received = vi.hoisted(() => ({
  frame: [] as Array<{ front?: unknown; side?: unknown }>,
  preset: [] as Array<{ front?: unknown; side?: unknown }>,
}))

vi.mock('./scene-camera-effects', () => ({
  FrameCamera: (props: { front?: unknown; side?: unknown }) => {
    received.frame.push(props)
    return null
  },
  PresetCamera: (props: { front?: unknown; side?: unknown }) => {
    received.preset.push(props)
    return null
  },
}))

// The camera rig is the unit under test; the canvas, the chrome, and every other in-canvas
// piece are replaced by inert stand-ins so the live view mounts under jsdom.
vi.mock('./scene-renderer-canvas', () => ({
  SceneRendererCanvas: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('./scene-readiness-boundary', () => ({
  SceneReadinessBoundary: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('./scene-pane-shell', () => ({
  ScenePaneShell: ({ children }: { children: ReactNode }) => <>{children}</>,
}))
vi.mock('./scene-chrome', () => ({ SceneChrome: () => null }))
vi.mock('./scene-view-toolbar', () => ({ SceneViewToolbar: () => null }))
vi.mock('./scene-proxy-overlay', () => ({ SceneProxyOverlay: () => null }))
vi.mock('./furniture-model-signals', () => ({ FurnitureModelSignals: () => null }))
vi.mock('./live-scene-root', () => ({ LiveSceneRoot: () => null }))
vi.mock('./scene-lighting', () => ({ SceneLighting: () => null }))
vi.mock('./scene-selection', () => ({ SceneSelection: () => null }))
vi.mock('./scene-proxies', () => ({ SceneProxyProjector: () => null }))
vi.mock('./near-wall-fade', () => ({ NearWallFade: () => null, nearWallFadeMode: () => 'off' }))
vi.mock('./orbit-camera-controls', () => ({ OrbitCameraControls: () => null }))
vi.mock('./walk-camera-controls', () => ({ WalkCameraControls: () => null }))
vi.mock('./ambient-occlusion-render-takeover', () => ({
  AmbientOcclusionRenderTakeover: () => null,
}))
vi.mock('./perceived-color-sampler', () => ({ PerceivedColorSampler: () => null }))
vi.mock('./renderer-memory-probe', () => ({ RendererMemoryProbe: () => null }))
vi.mock('./perceived-color-context', () => ({ usePerceivedColorStore: () => ({}) }))
vi.mock('./live-scene-frame-signal', () => ({
  LiveSceneFrameSignal: () => null,
  useDrawnRevision: () => ({ drawnRevision: 0, noteDrawnRevision: () => {} }),
}))
vi.mock('./scene-revision', () => ({ useSceneRevision: () => 0 }))
vi.mock('./use-live-view-readiness', () => ({
  useLiveViewReadiness: () => ({
    noteSessionApplied: () => () => {},
    notePipelineBuildStarted: () => {},
    notePipelineSettled: () => {},
    noteFrameDrawn: () => {},
  }),
}))
vi.mock('./use-scene-proxies', () => ({
  useSceneProxies: () => ({
    proxies: [],
    selectedIds: [],
    onSelect: () => {},
    setPositions: () => {},
  }),
}))
vi.mock('./use-doorway-target', () => ({ useDoorwayTarget: () => null }))
vi.mock('./use-scene-environment', () => ({
  useSceneEnvironment: () => ({
    colorTemperatureK: 6500,
    environment: {
      mode: 'schematic',
      observedAt: { date: '2026-03-20', minutesSinceMidnight: 630 },
      cloudCover: 0.2,
      colorCheck: false,
    },
  }),
}))
vi.mock('./use-scene-navigation', () => ({
  useSceneNavigation: () => ({
    mode: 'orbit',
    userControlled: false,
    presetRequest: null,
    presetPose: null,
    savedCamera: null,
    selectionEnabled: true,
    revealInterior: false,
    walkPose: null,
    openDoorIds: [],
    aimGuide: null,
    notePresetApplied: () => {},
    markUserControlled: () => {},
    noteCameraLeft: () => {},
    noteWalkPose: () => {},
    noteOpenDoors: () => {},
  }),
}))
vi.mock('./use-framed-scene', () => {
  const pose = {
    position: { x: 0, y: 0, z: 0 },
    target: { x: 0, y: 0, z: 0 },
    near: 1,
    far: 2,
  }
  const framed = {
    root: {},
    pose,
    bounds: {},
    framingBounds: {},
    nearWallTargets: [],
    roomPolygons: [],
  }
  return {
    useFramedScene: () => ({
      graph: { nodes: [] },
      buildingView: 'full',
      edgeOverlay: false,
      toggleEdgeOverlay: () => {},
      framed,
      modelsVersion: 0,
      groundTexture: 'ready',
      onSceneAttached: () => () => {},
    }),
  }
})

afterEach(cleanup)
beforeEach(() => {
  received.frame.length = 0
  received.preset.length = 0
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

const ROOM: RoomSceneNode = {
  id: 'room:parlor',
  kind: 'room',
  floorId: GROUND_FLOOR,
  polygon: ROOM_RING,
  clearPolygon: ROOM_RING,
  area: 1,
}

const NORTH_WALL: WallSceneNode = {
  id: 'wall:north',
  kind: 'wall',
  floorId: GROUND_FLOOR,
  path: linePath(NORTH_WEST, NORTH_EAST),
  thickness: WALL_THICKNESS,
}

const NORTH_DOOR: OpeningSceneNode = {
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
}

const GRAPH_WITH_NORTH_DOOR = {
  nodes: [],
  walls: [NORTH_WALL],
  rooms: [ROOM],
  underlays: [],
  openings: [NORTH_DOOR],
  dimensions: [],
  stairs: [],
  furniture: [],
} satisfies SceneGraph

const OPENING_LIGHT: EnvironmentState = {
  mode: 'schematic',
  observedAt: { date: '2026-03-20', minutesSinceMidnight: TEN_THIRTY },
  cloudCover: 0.2,
  colorCheck: false,
}

const session = {
  getSceneGraph: () => GRAPH_WITH_NORTH_DOOR,
  getProject: () => ({ site: NORTH_UP }),
  subscribe: () => () => {},
} as unknown as EditorSession

function renderLiveView(): void {
  render(
    <EditorSessionProvider session={session}>
      <EnvironmentSessionProvider store={createEnvironmentSessionStore(OPENING_LIGHT)}>
        <LiveSceneView />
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

describe('the live scene view camera rig', () => {
  const expectedSide: Side = shadedSide({
    site: NORTH_UP,
    front: FRONT_NORTH,
    light: OPENING_LIGHT,
  })

  it('frames the first view from the project front and the entry side', () => {
    renderLiveView()

    const props = received.frame.at(-1)
    expectFrontNorth(props?.front)
    expect(props?.side).toBe(expectedSide)
  })

  it('snaps the Entrance preset from the project front and the entry side', () => {
    renderLiveView()

    const props = received.preset.at(-1)
    expectFrontNorth(props?.front)
    expect(props?.side).toBe(expectedSide)
  })
})
