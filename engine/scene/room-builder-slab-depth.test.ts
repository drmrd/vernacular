import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { deriveSceneGraph, floorSlabThickness, wallHeight } from '../../core'
import type { RoomSceneNode } from '../../core'
import {
  GROUND,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildRoomShell } from './room-builder'
import { floorMeshesOf, roomWith } from './room-cut-test-support'
import { slabSideFaces } from './room-side-face-test-support'

// The structure under an upper story 3000 mm above a story with 2438 mm walls.
const DEEP_SLAB_MM = 562
const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 3000
const PROBE = { x: 500, y: 500 }
const NORTH_WALL_CENTER = { x: 3000, y: 0 }
const PRECISION = 3

function deep(room: RoomSceneNode): RoomSceneNode {
  return { ...room, slabThickness: DEEP_SLAB_MM }
}

function boundsOf(meshes: readonly THREE.Object3D[]): THREE.Box3 {
  const box = new THREE.Box3()
  for (const mesh of meshes) box.expandByObject(mesh)
  return box
}

function slabBoundsOf(room: RoomSceneNode): THREE.Box3 {
  return boundsOf(floorMeshesOf(buildRoomShell(room, new NeutralMaterialProvider())))
}

function ceilingBoundsOf(room: RoomSceneNode): THREE.Box3 {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return boundsOf(group.children.filter((child) => child.userData.surface?.kind === 'ceiling'))
}

/** The distinct vertical spans of the slab side faces, as "base to top". */
function sideSpansOf(room: RoomSceneNode): string[] {
  const spans = slabSideFaces(room).map(
    (face) => `${Math.round(face.bottom)} to ${Math.round(face.top)}`,
  )
  return [...new Set(spans)]
}

describe('buildRoomShell floor slab as deep as its room node says', () => {
  const room = roomWith(WIDE_ROOM, [])

  it('hangs the base the slab thickness below the finished floor', () => {
    const bounds = slabBoundsOf(deep(room))

    expect(bounds.max.y).toBeCloseTo(0, PRECISION)
    expect(bounds.min.y).toBeCloseTo(-DEEP_SLAB_MM, PRECISION)
  })

  it('runs every side face the full depth', () => {
    expect(sideSpansOf(deep(room))).toEqual([`${-DEEP_SLAB_MM} to 0`])
  })

  it('meets the wall tops of the story below', () => {
    const graph = deriveSceneGraph(
      projectOf([
        floorWithWalls(GROUND, 0, rectangleWalls(GROUND, { x: 0, y: 0 }, WIDE_ROOM)),
        floorWithWalls(UPPER, UPPER_ELEVATION_MM, rectangleWalls(UPPER, { x: 0, y: 0 }, WIDE_ROOM)),
      ]),
    )
    const wallTops = graph.walls.filter((wall) => wall.floorId === GROUND).map(wallHeight)

    const slabBase = UPPER_ELEVATION_MM + slabBoundsOf(roomAt(graph, UPPER, PROBE)).min.y

    expect(wallTops).toHaveLength(4)
    for (const top of wallTops) expect(slabBase).toBeCloseTo(top, PRECISION)
  })

  it('keeps the placeholder depth for a room with no floor below', () => {
    expect(room.slabThickness).toBeUndefined()
    expect(slabBoundsOf(room).min.y).toBeCloseTo(-floorSlabThickness(), PRECISION)
    expect(sideSpansOf(room)).toEqual([`${-floorSlabThickness()} to 0`])
  })

  it('leaves the finished floor and the ceiling where they were', () => {
    expect(slabBoundsOf(deep(room)).max.y).toBeCloseTo(slabBoundsOf(room).max.y, PRECISION)
    expect(ceilingBoundsOf(deep(room))).toEqual(ceilingBoundsOf(room))
    expect(ceilingBoundsOf(room).min.y).toBeCloseTo(room.ceilingHeight!, PRECISION)
  })
})

describe('buildRoomShell deep floor slab of a room that a chimney stack cuts', () => {
  it.each([
    ['through the middle', WIDE_ROOM_CENTER],
    ['across a wall', NORTH_WALL_CENTER],
  ])('runs every wall of a cut %s the full depth', (_name, position) => {
    const room = deep(roomWith(WIDE_ROOM, [stackAt(position)]))

    expect(room.cut).toBeDefined()
    expect(sideSpansOf(room)).toEqual([`${-DEEP_SLAB_MM} to 0`])
    expect(slabBoundsOf(room).min.y).toBeCloseTo(-DEEP_SLAB_MM, PRECISION)
  })
})
