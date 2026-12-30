import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import {
  createSceneGraphDeriver,
  deriveSceneGraph,
  floorSlabThickness,
  wallHeight,
} from '../../core'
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
import { roomWith, slabMeshesOf } from './room-cut-test-support'
import { slabSideFaces } from './room-side-face-test-support'

// The structure under an upper story 3000 mm above a story with 2438 mm walls.
const DEEP_SLAB_MM = 562
// The structure under an upper story 2600 mm above a story with 2400 mm walls.
const SHALLOW_SLAB_MM = 200
const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 3000
const PROBE = { x: 500, y: 500 }
const NORTH_WALL_CENTER = { x: 3000, y: 0 }
const PRECISION = 3

function withDepth(room: RoomSceneNode, slabThickness: number): RoomSceneNode {
  return { ...room, slabThickness }
}

function deep(room: RoomSceneNode): RoomSceneNode {
  return withDepth(room, DEEP_SLAB_MM)
}

function boundsOf(meshes: readonly THREE.Object3D[]): THREE.Box3 {
  const box = new THREE.Box3()
  for (const mesh of meshes) box.expandByObject(mesh)
  return box
}

function slabBoundsOf(room: RoomSceneNode): THREE.Box3 {
  return boundsOf(slabMeshesOf(buildRoomShell(room, new NeutralMaterialProvider())))
}

function ceilingBoundsOf(room: RoomSceneNode): THREE.Box3 {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return boundsOf(group.children.filter((child) => child.userData.surface?.kind === 'room-ceiling'))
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

  it.each([DEEP_SLAB_MM, SHALLOW_SLAB_MM])(
    'hangs the base %i mm below the finished floor when the room node says so',
    (depth) => {
      const bounds = slabBoundsOf(withDepth(room, depth))

      expect(bounds.max.y).toBeCloseTo(0, PRECISION)
      expect(bounds.min.y).toBeCloseTo(-depth, PRECISION)
    },
  )

  it.each([DEEP_SLAB_MM, SHALLOW_SLAB_MM])('runs every side face the full %i mm', (depth) => {
    expect(sideSpansOf(withDepth(room, depth))).toEqual([`${-depth} to 0`])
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

describe('buildRoomShell deep floor slab of a cut room, as the scene graph derives it', () => {
  const floorAt = (id: string, elevation: number) =>
    floorWithWalls(id, elevation, rectangleWalls(id, { x: 0, y: 0 }, WIDE_ROOM))
  const project = projectOf(
    [floorAt(GROUND, 0), floorAt(UPPER, UPPER_ELEVATION_MM)],
    [stackAt(WIDE_ROOM_CENTER)],
  )
  const warm = createSceneGraphDeriver()
  warm({ ...project, chimneys: [] })

  it.each([
    ['the pure projection', deriveSceneGraph(project)],
    ['a warm deriver that gets the stack as an edit', warm(project)],
  ])('runs the slab the full depth from %s', (_name, graph) => {
    const room = roomAt(graph, UPPER, PROBE)

    expect(room.cut).toBeDefined()
    expect(sideSpansOf(room)).toEqual([`${-DEEP_SLAB_MM} to 0`])
    expect(slabBoundsOf(room).min.y).toBeCloseTo(-DEEP_SLAB_MM, PRECISION)
  })
})
