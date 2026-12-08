import type { ReactNode } from 'react'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import {
  linePath,
  type EnvironmentState,
  type OpeningSceneNode,
  type PlanDirection,
  type Point,
  type RoomSceneNode,
  type SceneGraph,
  type Site,
  type WallSceneNode,
} from '../../core'
import { shadedSide } from '../../core/scene/entry-pose'
import type { EditorSession } from '../../session'
import {
  createEnvironmentSessionStore,
  type EnvironmentSessionStore,
} from '../environment/environment-session-store'
import { EditorSessionProvider } from './editor-session-provider'
import { EnvironmentSessionProvider } from './environment-session-provider'
import { useEntrySide } from './use-entry-side'
import { sceneNode } from '../../core/scene/scene-node-test-support'

afterEach(cleanup)

const GROUND_FLOOR = 'ground'
const WALL_THICKNESS = 200
const ROOM_SIZE = 4000
const DOOR_WIDTH = 900
const DOOR_HEIGHT = 2032
const TEN_THIRTY = 630
const THREE_O_CLOCK = 900

const SOUTH_WEST: Point = { x: 0, y: 0 }
const SOUTH_EAST: Point = { x: ROOM_SIZE, y: 0 }
const NORTH_EAST: Point = { x: ROOM_SIZE, y: ROOM_SIZE }
const NORTH_WEST: Point = { x: 0, y: ROOM_SIZE }
const ROOM_RING = [SOUTH_WEST, SOUTH_EAST, NORTH_EAST, NORTH_WEST]

const NORTH_UP: Site = { northBearing: 0 }
const FRONT_NORTH: PlanDirection = { x: 0, y: 1 }
const FRONT_SOUTH: PlanDirection = { x: 0, y: -1 }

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

const SOUTH_WALL: WallSceneNode = sceneNode<WallSceneNode>({
  id: 'wall:south',
  kind: 'wall',
  floorId: GROUND_FLOOR,
  path: linePath(SOUTH_WEST, SOUTH_EAST),
  thickness: WALL_THICKNESS,
})

const SOUTH_DOOR: OpeningSceneNode = {
  ...NORTH_DOOR,
  id: 'opening:south-door',
  center: { x: ROOM_SIZE / 2, y: 0 },
  normal: { x: 0, y: 1 },
  hostWallId: 'south',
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

const GRAPH_WITH_SOUTH_DOOR = {
  ...GRAPH_WITH_NORTH_DOOR,
  walls: [SOUTH_WALL],
  openings: [SOUTH_DOOR],
} satisfies SceneGraph

function marchLight(minutesSinceMidnight: number): EnvironmentState {
  return {
    style: 'drafting',
    observedAt: { date: '2026-03-20', minutesSinceMidnight },
    cloudCover: 0.2,
    colorCheck: false,
  }
}

// The hook reads the project's site and scene graph and subscribes to the session; one fixed
// project is enough to put a front and a site in front of it.
function sessionOfProjectOnSite(site: Site): EditorSession {
  return {
    getSceneGraph: () => GRAPH_WITH_NORTH_DOOR,
    getProject: () => ({ site }),
    subscribe: () => () => {},
  } as unknown as EditorSession
}

function wrapperFor(session: EditorSession, store: EnvironmentSessionStore) {
  return ({ children }: { children: ReactNode }) => (
    <EditorSessionProvider session={session}>
      <EnvironmentSessionProvider store={store}>{children}</EnvironmentSessionProvider>
    </EditorSessionProvider>
  )
}

describe('useEntrySide', () => {
  it('holds the side the opening light gives after the user moves the light', () => {
    const openingLight = marchLight(TEN_THIRTY)
    const laterLight = marchLight(THREE_O_CLOCK)
    const store = createEnvironmentSessionStore(openingLight)
    const session = sessionOfProjectOnSite(NORTH_UP)
    const wrapper = wrapperFor(session, store)
    const sideAt = (light: EnvironmentState) =>
      shadedSide({ site: NORTH_UP, front: FRONT_NORTH, light })
    expect(sideAt(openingLight)).toBe('right')
    expect(sideAt(laterLight)).toBe('left')

    const { result } = renderHook(() => useEntrySide(), { wrapper })
    expect(result.current).toBe('right')

    act(() => {
      store.setEnvironment(laterLight)
    })

    expect(result.current).toBe('right')
  })

  it('holds the opening side when the view mounts again after the user moved the light', () => {
    const openingLight = marchLight(TEN_THIRTY)
    const laterLight = marchLight(THREE_O_CLOCK)
    const store = createEnvironmentSessionStore(openingLight)
    const session = sessionOfProjectOnSite(NORTH_UP)
    const wrapper = wrapperFor(session, store)
    expect(shadedSide({ site: NORTH_UP, front: FRONT_NORTH, light: laterLight })).toBe('left')

    renderHook(() => useEntrySide(), { wrapper }).unmount()
    act(() => {
      store.setEnvironment(laterLight)
    })
    const { result } = renderHook(() => useEntrySide(), { wrapper })

    expect(result.current).toBe('right')
  })

  it('turns the side with the front when the entrance moves to another wall', () => {
    const openingLight = marchLight(TEN_THIRTY)
    const store = createEnvironmentSessionStore(openingLight)
    let graph: SceneGraph = GRAPH_WITH_NORTH_DOOR
    const listeners = new Set<() => void>()
    const session = {
      getSceneGraph: () => graph,
      getProject: () => ({ site: NORTH_UP }),
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
    } as unknown as EditorSession
    const sideFacing = (front: PlanDirection) =>
      shadedSide({ site: NORTH_UP, front, light: openingLight })
    expect(sideFacing(FRONT_NORTH)).toBe('right')
    expect(sideFacing(FRONT_SOUTH)).toBe('left')

    const { result } = renderHook(() => useEntrySide(), { wrapper: wrapperFor(session, store) })
    expect(result.current).toBe('right')

    act(() => {
      graph = GRAPH_WITH_SOUTH_DOOR
      listeners.forEach((listener) => listener())
    })

    expect(result.current).toBe('left')
  })
})
