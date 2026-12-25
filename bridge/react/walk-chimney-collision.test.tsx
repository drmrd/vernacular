import { act, cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  WALK_EYE_HEIGHT_MM,
  chimneyKind,
  createChimney,
  createEmptyProject,
  createFloor,
  createWall,
  nodesOf,
  type Chimney,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { createActiveFloorStore } from '../active-floor/active-floor-store'
import { createSceneSessionStore, SceneSessionProvider } from '../index'
import { openPartsWith } from '../open-parts-test-support'
import { ActiveFloorProvider } from './active-floor-provider'
import { EditorSessionProvider } from './editor-session-provider'
import { drawFrame, frameSubscribers, threeState } from './fiber-frame-test-support'
import { MAX_FRAME_STEP_S } from './frame-step'
import { viewRootOnce } from './scene-view-once-test-support'
import { viewSceneGraph } from './view-scene-graph'
import { WalkCameraControls } from './walk-camera-controls'

vi.mock('@react-three/fiber', async () =>
  (await import('./fiber-frame-test-support')).fiberStandIn(),
)

const GROUND = { id: 'ground', elevation: 0 }
const UPPER = { id: 'upper', elevation: 3000 }
const ROOM_MM = 6000
const WALL_THICKNESS_MM = 200
const STACK_MM = 610
const WALKER_RADIUS_MM = 250
const FRAME_S = 1 / 60

// The room runs from x 0 to 6000 and, with plan north as world -Z, from z 0 to -6000.
const MIDDLE = ROOM_MM / 2
const WEST_WALL_FACE = WALL_THICKNESS_MM / 2
// Where a walker's center stops, from the center of a stack to any side of it.
const STANDOFF = STACK_MM / 2 + WALKER_RADIUS_MM

const HEADING = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 }

interface Spot {
  x: number
  z: number
}

function stackAt(x: number, baseFloorId = GROUND.id): Chimney {
  return createChimney({
    id: 'stack',
    position: { x, y: MIDDLE },
    width: STACK_MM,
    depth: STACK_MM,
    baseFloorId,
  })
}

function room(floor: { id: string; elevation: number }) {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_MM, y: 0 },
    { x: ROOM_MM, y: ROOM_MM },
    { x: 0, y: ROOM_MM },
  ] as const
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] ?? corner, {
      id: `${floor.id}-wall-${index}`,
      thickness: WALL_THICKNESS_MM,
    }),
  )
  return createFloor(floor.id, { ...floor, walls })
}

/** A room on each of two floors, with the given stacks. */
function house(chimneys: Chimney[]) {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  project.floors = [room(GROUND), room(UPPER)]
  project.chimneys = chimneys
  return createEditorSession(project)
}

function press(type: 'keydown' | 'keyup', code: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { code }))
  })
}

function cameraPosition(): { x: number; y: number; z: number } {
  const call = threeState.camera.position.set.mock.lastCall as [number, number, number] | undefined
  if (call === undefined) throw new Error('the controls never placed the camera')
  return { x: call[0], y: call[1], z: call[2] }
}

/** Holds a walk key for a number of frames and returns where the walker was after each. */
function walk(code: string, frames: number, frameSeconds = FRAME_S) {
  press('keydown', code)
  const path = Array.from({ length: frames }, () => {
    drawFrame(frameSeconds)
    return cameraPosition()
  })
  press('keyup', code)
  return path
}

interface Entry {
  chimneys: Chimney[]
  floorId: string
  from: Spot
  yaw: number
}

/** Enters walk mode in the house, on one floor, at a spot and a heading. */
function enterWalk({ chimneys, floorId, from, yaw }: Entry) {
  const session = house(chimneys)
  const activeFloor = createActiveFloorStore(floorId)
  const sceneSession = createSceneSessionStore({ scope: 'floor' })
  const root = viewRootOnce(
    viewSceneGraph({
      rawGraph: session.getSceneGraph(),
      scope: 'floor',
      activeFloorId: floorId,
      includeUnderground: true,
      cameraMode: sceneSession.getSceneSession().cameraMode,
    }),
  )
  function wrapper({ children }: { children: ReactNode }) {
    return (
      <EditorSessionProvider session={session}>
        <SceneSessionProvider store={sceneSession}>
          <ActiveFloorProvider store={activeFloor}>{children}</ActiveFloorProvider>
        </SceneSessionProvider>
      </EditorSessionProvider>
    )
  }
  render(
    <WalkCameraControls
      enabled
      aimGuide={false}
      root={root}
      savedWalkPose={{ position: { ...from, y: WALK_EYE_HEIGHT_MM }, yaw, pitch: 0 }}
      storedOpenDoorIds={openPartsWith({})}
      onUserControl={vi.fn()}
      onWalkPose={vi.fn()}
      onOpenDoors={vi.fn()}
    />,
    { wrapper },
  )
  const goToFloor = (next: string) => act(() => activeFloor.setActiveFloorId(next))
  return { session, goToFloor }
}

afterEach(() => {
  cleanup()
  frameSubscribers.clear()
  threeState.camera.position.set.mockClear()
})

const APPROACHES = [
  {
    side: 'south',
    from: { x: MIDDLE, z: -1000 },
    yaw: HEADING.north,
    stop: { x: MIDDLE, z: -MIDDLE + STANDOFF },
  },
  {
    side: 'north',
    from: { x: MIDDLE, z: -5000 },
    yaw: HEADING.south,
    stop: { x: MIDDLE, z: -MIDDLE - STANDOFF },
  },
  {
    side: 'west',
    from: { x: 1000, z: -MIDDLE },
    yaw: HEADING.east,
    stop: { x: MIDDLE - STANDOFF, z: -MIDDLE },
  },
  {
    side: 'east',
    from: { x: 5000, z: -MIDDLE },
    yaw: HEADING.west,
    stop: { x: MIDDLE + STANDOFF, z: -MIDDLE },
  },
]

describe.each([GROUND, UPPER])('walking into a chimney stack on the $id floor', (floor) => {
  it.each(APPROACHES)('stops at its $side side', ({ from, yaw, stop }) => {
    const { session } = enterWalk({ chimneys: [stackAt(MIDDLE)], floorId: floor.id, from, yaw })
    const stacked = nodesOf(session.getSceneGraph(), chimneyKind).map((node) => node.floorId)
    expect(stacked).toEqual([GROUND.id, UPPER.id])

    walk('KeyW', 60)

    const end = cameraPosition()
    expect(end.x).toBeCloseTo(stop.x, 0)
    expect(end.z).toBeCloseTo(stop.z, 0)
    expect(end.y).toBe(floor.elevation + WALK_EYE_HEIGHT_MM)
  })
})

describe('walking where a stack stands on another floor', () => {
  it('passes on the floor below the stack and stops on the floor that has it', () => {
    const { goToFloor } = enterWalk({
      chimneys: [stackAt(MIDDLE, UPPER.id)],
      floorId: GROUND.id,
      from: { x: MIDDLE, z: -1000 },
      yaw: HEADING.north,
    })

    walk('KeyW', 70)
    expect(cameraPosition().z).toBeCloseTo(-4500, 0)

    goToFloor(UPPER.id)
    walk('KeyS', 70)

    expect(cameraPosition().z).toBeCloseTo(-MIDDLE - STANDOFF, 0)
  })
})

describe('walking around a stack that stands by a wall', () => {
  const STANDS_OFF_WALL = WEST_WALL_FACE + WALKER_RADIUS_MM

  it('stays clear of both in the inner corner of a flush stack, and can walk away', () => {
    const corner = { x: STANDS_OFF_WALL, z: -MIDDLE + STANDOFF }
    enterWalk({
      chimneys: [stackAt(WEST_WALL_FACE + STACK_MM / 2)],
      floorId: GROUND.id,
      from: { x: corner.x + 1000, z: corner.z + 1000 },
      yaw: -Math.PI / 4,
    })

    const path = walk('KeyW', 120)

    expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThanOrEqual(corner.x - 0.5)
    expect(Math.min(...path.map((spot) => spot.z))).toBeGreaterThanOrEqual(corner.z - 0.5)
    expect(cameraPosition().x).toBeCloseTo(corner.x, 0)
    expect(cameraPosition().z).toBeCloseTo(corner.z, 0)

    walk('KeyS', 30)

    expect(cameraPosition().x).toBeGreaterThan(corner.x + 500)
    expect(cameraPosition().z).toBeGreaterThan(corner.z + 500)
  })

  // A 300 mm gap is narrower than the walker, so the stack and the wall push against each other.
  it.each([
    { into: 'the gap from the south', from: { x: 350, z: -1000 }, yaw: HEADING.north },
    { into: 'the gap from the north', from: { x: 350, z: -5000 }, yaw: HEADING.south },
    { into: 'the gap aslant', from: { x: 1350, z: -1445 }, yaw: -Math.atan(0.8) },
    { into: 'the stack toward the wall', from: { x: 3000, z: -MIDDLE }, yaw: HEADING.west },
  ])('never crosses the wall when walking into $into', ({ from, yaw }) => {
    const gap = 300
    enterWalk({
      chimneys: [stackAt(WEST_WALL_FACE + gap + STACK_MM / 2)],
      floorId: GROUND.id,
      from,
      yaw,
    })

    const path = walk('KeyW', 60, MAX_FRAME_STEP_S)

    expect(Math.min(...path.map((spot) => spot.x))).toBeGreaterThan(0)
  })
})
