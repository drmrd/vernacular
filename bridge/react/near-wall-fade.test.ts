import { describe, expect, it, vi } from 'vitest'

import type { Bounds3, Point, Vector3 } from '../../core'
import { findByEntityId } from '../../engine/testing'
import type { FramedScene } from '../../engine'
import { fadeCameraOutside, nearWallFadeMode } from './near-wall-fade'
import { mountNearWallFade, type FrameRecorder } from './near-wall-fade-frame-test-support'
import { opacitiesOf, squareRoomWithSouthWindow } from './near-wall-fade-test-support'
import { builtinView, updateAndFrame } from './scene-view-once-test-support'

const frames = vi.hoisted((): FrameRecorder => ({ onFrame: undefined, invalidate: vi.fn() }))

vi.mock('@react-three/fiber', () => ({
  useFrame: (callback: FrameRecorder['onFrame']) => {
    frames.onFrame = callback
  },
  useThree: (select: (state: { invalidate: () => void }) => unknown) =>
    select({ invalidate: frames.invalidate }),
}))

function point(x: number, y: number): Point {
  return { x, y }
}

function world(x: number, y: number, z: number): Vector3 {
  return { x, y, z }
}

// A single axis-aligned square room spanning (0,0)..(4000,4000) in plan mm, with a
// building top of 3000mm (an eye-height camera sits comfortably under it).
const room: readonly Point[] = [point(0, 0), point(4000, 0), point(4000, 4000), point(0, 4000)]
const BUILDING_TOP_WORLD_MM = 3000
const EYE_HEIGHT_WORLD_MM = 1700
const ABOVE_ROOF_WORLD_MM = 8000

describe('fadeCameraOutside', () => {
  it('engages the fade for a camera above the building top, even inside the footprint in plan', () => {
    // Plan (2000, 2000) sits squarely inside the room, but the camera hovers well above
    // the building's top elevation, so the fade must stay engaged rather than stand down.
    const outside = fadeCameraOutside(world(2000, ABOVE_ROOF_WORLD_MM, -2000), {
      roomPolygons: [room],
      buildingTopWorld: BUILDING_TOP_WORLD_MM,
    })

    expect(outside).toBe(true)
  })

  it('stands the fade down for a camera inside the footprint at eye height', () => {
    // Plan (2000, 2000) sits squarely inside the room and the camera sits at ordinary
    // eye height, well under the building's top elevation.
    const outside = fadeCameraOutside(world(2000, EYE_HEIGHT_WORLD_MM, -2000), {
      roomPolygons: [room],
      buildingTopWorld: BUILDING_TOP_WORLD_MM,
    })

    expect(outside).toBe(false)
  })
})

// The south wall of the square room runs along world z = 0 from x = 0 to x = 4000, so a
// camera level with it and in front of its middle stands z millimeters from its run.
function inFrontOfSouthWall(distance: number): Vector3 {
  return world(2000, EYE_HEIGHT_WORLD_MM, distance)
}

// Outside the room, in front of both the south wall and the east wall.
const OFF_SOUTH_EAST_CORNER = world(6000, EYE_HEIGHT_WORLD_MM, 2000)

// A 6-8-10 box, so distances are read against a diagonal of 10000 that no side of the box
// and nothing about the room itself equals.
const TEN_METER_DIAGONAL_BOX: Bounds3 = { min: world(0, 0, -8000), max: world(6000, 0, 0) }

const SOLID = [1]
const FADED = [0.1]
const ALL_SOLID = { south: SOLID, east: SOLID, north: SOLID, west: SOLID }
const SOUTH_AND_EAST_FADED = { ...ALL_SOLID, south: FADED, east: FADED }
const HALFWAY_OPACITY = 0.55
const OPACITY_DIGITS = 6
const STATES = ['off', 'when-close', 'always'] as const

/** The distinct opacities of each wall of the square room. */
function squareRoomWallOpacities(root: FramedScene['root']) {
  const of = (id: string): number[] => opacitiesOf(findByEntityId(root, id))
  return { south: of('wall:s'), east: of('wall:e'), north: of('wall:n'), west: of('wall:w') }
}

/** The square room as one update of a fresh scene view draws it, root and extent together. */
function framedSquareRoom(): FramedScene {
  return updateAndFrame(builtinView(), { graph: squareRoomWithSouthWindow() })
}

describe('NearWallFade', () => {
  it('fades by distance in the when-close state, with the diagonal of the framed box', () => {
    const framed = {
      ...framedSquareRoom(),
      framingBounds: TEN_METER_DIAGONAL_BOX,
    }
    const fade = mountNearWallFade(frames, framed, 'when-close')
    const southAt = (distance: number): number[] => {
      fade.frame(inFrontOfSouthWall(distance))
      return squareRoomWallOpacities(framed.root).south
    }

    expect(southAt(4000)).toEqual(SOLID)
    expect(southAt(2750)).toEqual([expect.closeTo(HALFWAY_OPACITY, OPACITY_DIGITS)])
    expect(southAt(1500)).toEqual(FADED)
  })

  it('fades at any distance in the always state', () => {
    const framed = framedSquareRoom()
    const fade = mountNearWallFade(frames, framed, 'always')

    fade.frame(inFrontOfSouthWall(40000))

    expect(squareRoomWallOpacities(framed.root).south).toEqual(FADED)
  })

  it('restores every wall in the off state', () => {
    const framed = framedSquareRoom()
    const fade = mountNearWallFade(frames, framed, 'always')
    fade.frame(OFF_SOUTH_EAST_CORNER)
    expect(squareRoomWallOpacities(framed.root)).toEqual(SOUTH_AND_EAST_FADED)

    fade.show('off')
    fade.frame(OFF_SOUTH_EAST_CORNER)

    expect(squareRoomWallOpacities(framed.root)).toEqual(ALL_SOLID)
  })

  it('restores every wall in walk mode in every state', () => {
    for (const state of STATES) {
      const framed = framedSquareRoom()
      const fade = mountNearWallFade(frames, framed, 'always')
      fade.frame(OFF_SOUTH_EAST_CORNER)
      expect(squareRoomWallOpacities(framed.root), state).toEqual(SOUTH_AND_EAST_FADED)

      fade.show(nearWallFadeMode('walk', state))
      fade.frame(OFF_SOUTH_EAST_CORNER)

      expect(squareRoomWallOpacities(framed.root), state).toEqual(ALL_SOLID)
      expect(nearWallFadeMode('orbit', state)).toBe(state)
    }
  })

  it('asks for a redraw when the mode changes', () => {
    const fade = mountNearWallFade(frames, framedSquareRoom(), 'always')
    frames.invalidate.mockClear()

    fade.show('off')

    expect(frames.invalidate).toHaveBeenCalled()
  })

  it('asks for a redraw when the walls to fade change', () => {
    const fade = mountNearWallFade(frames, framedSquareRoom(), 'always')
    frames.invalidate.mockClear()

    fade.rebuild(framedSquareRoom())

    expect(frames.invalidate).toHaveBeenCalled()
  })
})
