import { cleanup } from '@testing-library/react'
import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  assignSurfaceTreatment,
  colorFromHex,
  deriveSceneGraph,
  pointInPolygon,
  solidTreatment,
  type Point,
  type RoomSceneNode,
} from '../../core'
import { HOUSE_FLOOR_ID } from '../../core/bay/bay-house-test-support'
import {
  LEFT_POINT,
  RIGHT_POINT,
  leftRoomSession,
  roomNodeAt,
  twoStoryRoomProject,
} from '../../core/commands/testing/room-finish-fixtures'
import { GROUND_FLOOR_ID } from '../../core/commands/testing/room-record-fixtures'
import { mountRoofTool } from '../../editor/elements/roof/roof-tool-test-support'
import { MID } from '../../editor/plan/cladding-on-the-plan-test-support'
import { fillsOf } from '../../editor/plan/face-strip-test-support'
import { lastDrawingOf, viewportOf } from '../../editor/plan/live-cladding-test-support'
import { recordThePaint } from '../../editor/plan/record-the-paint-test-support'
import { roomFillColors } from '../../editor/plan/room-fill-colors'
import {
  EAST_POINT,
  WEST_POINT,
  finish as paintOn,
  finishRoomWalls,
  partitionedHouse,
} from '../../engine/scene/indoor-wall-faces-test-support'
import { drawnAt, lookOf } from '../../engine/scene/room-band-wall-face-test-support'
import { meshesDrawing } from '../../engine/scene/room-cut-test-support'
import { findByEntityId, sceneOnce } from '../../engine/testing'

const STORY_RED = '#aa2211'
const OWN_BLUE = '#1133cc'

const solid = (hex: string) => solidTreatment(colorFromHex(hex), 'matte')

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** The colors in which the 3D view draws the walking surface of the room. */
function floorColorsIn3d(root: THREE.Object3D, room: RoomSceneNode): Set<string> {
  const group = findByEntityId(root, room.id)
  if (group === null) throw new Error(`the scene has no ${room.id}`)
  return new Set(
    meshesDrawing(group, 'top')
      .flatMap((mesh) => [mesh.material].flat())
      .filter((material) => material.name === 'top')
      .map((material) => `#${(material as THREE.MeshStandardMaterial).color.getHexString()}`),
  )
}

describe('the floor finish of a room', () => {
  it('has in the plan fill the color of the floor of that room in 3D', () => {
    const { project, dispatcher, finish } = leftRoomSession(twoStoryRoomProject())
    const storyFloor = { kind: 'floor', floorId: GROUND_FLOOR_ID } as const
    dispatcher.dispatch(assignSurfaceTreatment(storyFloor, solid(STORY_RED)))
    finish(solid(OWN_BLUE))
    const rooms = [LEFT_POINT, RIGHT_POINT].map((point) => roomNodeAt(project, point))
    const { root } = sceneOnce(deriveSceneGraph(project), { paint: project.paint })

    const planFills = roomFillColors(project.paint, rooms)

    expect(rooms.map((room) => planFills.get(room.id))).toEqual([OWN_BLUE, STORY_RED])
    for (const room of rooms) {
      expect(floorColorsIn3d(root, room)).toEqual(new Set([planFills.get(room.id)]))
    }
  })
})

const WEST_WALLS = '#aa3322'
const EAST_WALLS = '#22aa55'
const OWN_SIDE = '#3344bb'
const EYE_MM = 1300

/** A stretch of wall toward a room: the middle of its plan strip, and a look at it in 3D. */
interface Stretch {
  readonly strip: Point
  readonly from: Point
  readonly to: Point
}

const stretch = (strip: Point, from: Point, to: Point): Stretch => ({ strip, from, to })

// The house is 8000 by 6000 mm, with a partition at x 4000.
const STRETCHES: Record<string, Stretch> = {
  southWest: stretch({ x: 2000, y: MID }, { x: 2000, y: 1500 }, { x: 2000, y: 0 }),
  southEast: stretch({ x: 6000, y: MID }, { x: 6000, y: 1500 }, { x: 6000, y: 0 }),
  northWest: stretch({ x: 2000, y: 6000 - MID }, { x: 2000, y: 4500 }, { x: 2000, y: 6000 }),
  northEast: stretch({ x: 6000, y: 6000 - MID }, { x: 6000, y: 4500 }, { x: 6000, y: 6000 }),
  west: stretch({ x: MID, y: 3000 }, { x: 1500, y: 3000 }, { x: 0, y: 3000 }),
  east: stretch({ x: 8000 - MID, y: 3000 }, { x: 6500, y: 3000 }, { x: 8000, y: 3000 }),
  partitionWest: stretch({ x: 4000 - MID, y: 3000 }, { x: 2500, y: 3000 }, { x: 4000, y: 3000 }),
  partitionEast: stretch({ x: 4000 + MID, y: 3000 }, { x: 5500, y: 3000 }, { x: 4000, y: 3000 }),
}

const eachStretch = <T>(of: (stretch: Stretch) => T): Record<string, T> =>
  Object.fromEntries(Object.entries(STRETCHES).map(([name, place]) => [name, of(place)]))

/** The partitioned house with a color for each room and one for the whole north side. */
function twoColoredRooms() {
  const project = partitionedHouse()
  finishRoomWalls(project, WEST_POINT, solid(WEST_WALLS))
  finishRoomWalls(project, EAST_POINT, solid(EAST_WALLS))
  paintOn(project, { kind: 'wall-face', wallId: 'north', side: 'left' }, solid(OWN_SIDE))
  return project
}

describe('the finish of the walls of a room', () => {
  it('has in each plan strip the color of the same stretch of wall in 3D', () => {
    const project = twoColoredRooms()
    const { root } = sceneOnce(deriveSceneGraph(project), { paint: project.paint })
    root.updateMatrixWorld(true)
    const inThreeD = eachStretch((look) => lookOf(drawnAt(root, look, EYE_MM).material).color)
    expect(inThreeD).toEqual({
      southWest: WEST_WALLS,
      southEast: EAST_WALLS,
      northWest: OWN_SIDE,
      northEast: OWN_SIDE,
      west: WEST_WALLS,
      east: EAST_WALLS,
      partitionWest: WEST_WALLS,
      partitionEast: EAST_WALLS,
    })
    const recorder = recordThePaint()
    const plan = mountRoofTool({ project, activeFloorId: HOUSE_FLOOR_ID })

    const drawing = lastDrawingOf(recorder)
    const stripsIn = (hex: string) => fillsOf(drawing, hex, viewportOf(plan))
    const inPlan = eachStretch(({ strip }) =>
      [WEST_WALLS, EAST_WALLS, OWN_SIDE].filter((hex) =>
        stripsIn(hex).some((ring) => pointInPolygon(strip, ring)),
      ),
    )

    expect(inPlan).toEqual(asStripColors(inThreeD))
  })
})

/** Each color as the one strip color that the plan should hold at its stretch. */
function asStripColors(colors: Record<string, unknown>): Record<string, unknown[]> {
  return Object.fromEntries(Object.entries(colors).map(([name, color]) => [name, [color]]))
}
