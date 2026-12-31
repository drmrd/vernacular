import { act, cleanup, render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import {
  WALK_EYE_HEIGHT_MM,
  createChimney,
  createEmptyProject,
  createFloor,
  createFurnitureInstance,
  createOpening,
  createWall,
  type Chimney,
  type FurnitureInstance,
  type Opening,
} from '../../core'
import { createEditorSession } from '../../session/testing'
import { createActiveFloorStore } from '../active-floor/active-floor-store'
import { createSceneSessionStore, SceneSessionProvider } from '../index'
import { openPartsWith } from '../open-parts-test-support'
import { ActiveFloorProvider } from './active-floor-provider'
import { EditorSessionProvider } from './editor-session-provider'
import { drawFrame, frameSubscribers, threeState } from './fiber-frame-test-support'
import { viewRootOnce } from './scene-view-once-test-support'
import { viewSceneGraph } from './view-scene-graph'
import { WalkCameraControls } from './walk-camera-controls'

// A walk through the live controls, in a room with chimney stacks and furniture. A test file that
// uses this replaces `@react-three/fiber` with the stand-in of fiber-frame-test-support.

export const GROUND = { id: 'ground', elevation: 0 }
export const UPPER = { id: 'upper', elevation: 3000 }
const ROOM_MM = 6000
const WALL_THICKNESS_MM = 200
export const STACK_MM = 610
export const WALKER_RADIUS_MM = 200
export const PIECE_WIDTH_MM = 900
export const PIECE_DEPTH_MM = 2000
const FRAMES_PER_SECOND = 60
const FRAME_S = 1 / FRAMES_PER_SECOND

// The room runs from x 0 to 6000 and, with plan north as world -Z, from z 0 to -6000.
export const MIDDLE = ROOM_MM / 2
export const WEST_WALL_FACE = WALL_THICKNESS_MM / 2
// Where a walker's center stops, from the center of a stack to any side of it.
export const STANDOFF = STACK_MM / 2 + WALKER_RADIUS_MM
// Where a walker's center stops, out from the west wall.
export const STANDS_OFF_WALL = WEST_WALL_FACE + WALKER_RADIUS_MM

export const HEADING = { north: 0, east: Math.PI / 2, south: Math.PI, west: -Math.PI / 2 }

export interface Spot {
  x: number
  z: number
}

interface Footprint {
  westFace: number
  width: number
  depth: number
}

/** Whether a spot is inside the footprint of a solid that stands in the middle of the room's depth. */
export function isInsideFootprint({ x, z }: Spot, { westFace, width, depth }: Footprint): boolean {
  return x > westFace && x < westFace + width && Math.abs(z + MIDDLE) < depth / 2
}

export function stackAt(x: number, baseFloorId = GROUND.id): Chimney {
  return createChimney({
    id: 'stack',
    position: { x, y: MIDDLE },
    width: STACK_MM,
    depth: STACK_MM,
    baseFloorId,
  })
}

/** An open door in the middle of the south wall of the ground floor. */
const SOUTH_DOOR_ID = 'south-door'

function southDoor(width: number): Opening {
  return createOpening({
    id: SOUTH_DOOR_ID,
    type: 'single-swing-door',
    hostWallId: `${GROUND.id}-wall-0`,
    position: MIDDLE,
    width,
  })
}

function room(floor: { id: string; elevation: number }, wallThickness: number) {
  const corners = [
    { x: 0, y: 0 },
    { x: ROOM_MM, y: 0 },
    { x: ROOM_MM, y: ROOM_MM },
    { x: 0, y: ROOM_MM },
  ] as const
  const walls = corners.map((corner, index) =>
    createWall(corner, corners[(index + 1) % corners.length] ?? corner, {
      id: `${floor.id}-wall-${index}`,
      thickness: wallThickness,
    }),
  )
  return createFloor(floor.id, { ...floor, walls })
}

/** A piece of furniture, 900 by 2000 mm, standing on the floor in the middle of the room's depth. */
export function pieceAt(x: number, height: number): FurnitureInstance {
  return createFurnitureInstance({
    id: 'piece',
    assetRef: { scope: 'project', contentHash: 'abc123' },
    position: { x, y: MIDDLE },
    footprint: { width: PIECE_WIDTH_MM, depth: PIECE_DEPTH_MM },
    height,
  })
}

interface House {
  chimneys?: Chimney[]
  furniture?: FurnitureInstance[]
  /** The width of an open door in the south wall of the ground floor; no door without it. */
  openDoorWidth?: number
  wallThickness?: number
}

/** A room on each of two floors, with the given stacks, and the furniture on each floor. */
function house({
  chimneys = [],
  furniture = [],
  openDoorWidth,
  wallThickness = WALL_THICKNESS_MM,
}: House) {
  const project = createEmptyProject({
    name: 'Invented house',
    units: 'metric',
    period: 'victorian',
    appVersion: '0.0.0',
  })
  const doors = openDoorWidth === undefined ? [] : [southDoor(openDoorWidth)]
  project.floors = [
    { ...room(GROUND, wallThickness), furniture, openings: doors },
    { ...room(UPPER, wallThickness), furniture },
  ]
  project.chimneys = chimneys
  return createEditorSession(project)
}

function press(type: 'keydown' | 'keyup', code: string) {
  act(() => {
    window.dispatchEvent(new KeyboardEvent(type, { code }))
  })
}

export function cameraPosition(): { x: number; y: number; z: number } {
  const call = threeState.camera.position.set.mock.lastCall as [number, number, number] | undefined
  if (call === undefined) throw new Error('the controls never placed the camera')
  return { x: call[0], y: call[1], z: call[2] }
}

/** Holds a walk key for a number of frames and returns where the walker was after each. */
export function walk(code: string, frames: number, frameSeconds = FRAME_S) {
  press('keydown', code)
  const path = Array.from({ length: frames }, () => {
    drawFrame(frameSeconds)
    return cameraPosition()
  })
  press('keyup', code)
  return path
}

function openDoorsOf({ openDoorWidth }: House) {
  return openPartsWith(
    openDoorWidth === undefined ? {} : { [`opening:${SOUTH_DOOR_ID}`]: ['primary'] },
  )
}

interface Entry extends House {
  floorId: string
  from: Spot
  yaw: number
}

/** Enters walk mode in the house, on one floor, at a spot and a heading. */
export function enterWalk({ floorId, from, yaw, ...built }: Entry) {
  const session = house(built)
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
      storedOpenDoorIds={openDoorsOf(built)}
      onUserControl={vi.fn()}
      onWalkPose={vi.fn()}
      onOpenDoors={vi.fn()}
    />,
    { wrapper },
  )
  const goToFloor = (next: string) => act(() => activeFloor.setActiveFloorId(next))
  return { session, goToFloor }
}

// A slant toward the west wall, and how long to walk into a gap beside it and then sideways.
const SLANT_DIVISOR = 6
const ASLANT_WEST = -Math.PI / SLANT_DIVISOR
const INTO_THE_GAP_S = 0.9
const SIDEWAYS_S = 0.6
const SOUTH_OF_THE_GAP_Z = -1000

/**
 * From the south, walks aslant into the gap between the west wall and a solid that stands off it,
 * then steps sideways toward the solid. Returns where the walker was after each frame.
 */
export function walkIntoGapThenSideways(
  solids: Pick<Entry, 'chimneys' | 'furniture'>,
  frameSeconds: number,
) {
  const from = { x: STANDS_OFF_WALL, z: SOUTH_OF_THE_GAP_Z }
  enterWalk({ ...solids, floorId: GROUND.id, from, yaw: ASLANT_WEST })
  return [
    ...walk('KeyW', Math.round(INTO_THE_GAP_S / frameSeconds), frameSeconds),
    ...walk('KeyD', Math.round(SIDEWAYS_S / frameSeconds), frameSeconds),
  ]
}

/** Unmounts the controls and forgets the frames and camera placements of the test before. */
export function leaveWalk() {
  cleanup()
  frameSubscribers.clear()
  threeState.camera.position.set.mockClear()
}
