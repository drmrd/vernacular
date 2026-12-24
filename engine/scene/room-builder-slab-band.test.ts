import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph } from '../../core'
import type { Point } from '../../core'
import {
  DIVIDER_CENTER,
  GROUND,
  NARROW_ROOM,
  WIDE_ROOM,
  WIDE_ROOM_CENTER,
  floorWithWalls,
  projectOf,
  rectangleWalls,
  roomAt,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { materialGroups, sceneOnce } from '../testing'
import { pickScene } from './pick-scene'
import { buildRoomShell } from './room-builder'
import { meshesDrawing, roomWith, slabMeshesOf } from './room-cut-test-support'
import { sideFaceMismatches } from './room-side-face-test-support'
import {
  DEEP_SLAB_MM,
  IN_THE_SLAB_MM,
  bandPickOf,
  deep,
  floorPickOf,
  level,
  sceneOf,
  shellOf,
  type Sight,
} from './room-slab-band-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { worldAt } from './wall-winding-test-support'

// The band is the sides of a slab that has a floor below. It is a mesh of its own, so that it can
// take the finish of the wall above, and a pick on it paints no floor.

const IN_THE_PLACEHOLDER_SLAB_MM = -100
const UPPER = 'floor-upper'
const UPPER_ELEVATION_MM = 3000
const IN_THE_BAND_MM = 2700
const PROBE = { x: 500, y: 500 }
const OUTSIDE_MM = 2000
const REACH_MM = 1000
const BLOCKER_MM = 200
// The floor and the base cap of a rectangle are two triangles each, and each of its four sides too.
const VERTICES_OF_A_BOX = 36
const SPLITTING_STACK = { width: 1400, depth: 1100 }
const NOTCH_CENTER = { x: 3000, y: 0 }
const COURT_MIN = { x: 2000, y: 1500 }
const COURT = { width: 2000, depth: 1000 }
const COURT_CENTER = { x: 3000, y: 2000 }

function straight(plan: Point, from: number, to: number): THREE.Raycaster {
  const direction = new THREE.Vector3(0, Math.sign(to - from), 0)
  return new THREE.Raycaster(worldAt(plan, from), direction)
}

/** Rays from outside a room of the size, one onto the middle of each side. */
function fromOutside({ width, depth }: typeof WIDE_ROOM): Sight[] {
  const middle = { x: width / 2, y: depth / 2 }
  return [
    { from: { x: middle.x, y: -OUTSIDE_MM }, to: middle },
    { from: { x: middle.x, y: depth + OUTSIDE_MM }, to: middle },
    { from: { x: -OUTSIDE_MM, y: middle.y }, to: middle },
    { from: { x: width + OUTSIDE_MM, y: middle.y }, to: middle },
  ]
}

/** Rays from a point toward each of the offsets from it. */
function outFrom(from: Point, offsets: readonly Point[]): Sight[] {
  return offsets.map(({ x, y }) => ({
    from,
    to: { x: from.x + x * REACH_MM, y: from.y + y * REACH_MM },
  }))
}

// The stack takes the middle of the divided room, so each ray from outside aims at one piece.
const AROUND_BOTH_PIECES: Sight[] = [
  { from: { x: 557, y: -OUTSIDE_MM }, to: { x: 557, y: 500 } },
  { from: { x: 557, y: NARROW_ROOM.depth + OUTSIDE_MM }, to: { x: 557, y: 3000 } },
  { from: { x: -OUTSIDE_MM, y: 500 }, to: { x: 557, y: 500 } },
  { from: { x: NARROW_ROOM.width + OUTSIDE_MM, y: 3000 }, to: { x: 557, y: 3000 } },
]

const WEST = { x: -1, y: 0 }
const EAST = { x: 1, y: 0 }
const MINUS_Y = { x: 0, y: -1 }
const PLUS_Y = { x: 0, y: 1 }

const room = roomWith(WIDE_ROOM, [])
const holed = roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])
const notched = roomWith(WIDE_ROOM, [stackAt(NOTCH_CENTER)])
const divided = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, SPLITTING_STACK)])
const courtAndNotch = roomWith(
  WIDE_ROOM,
  [stackAt(NOTCH_CENTER)],
  rectangleWalls('court', COURT_MIN, COURT),
)

describe('the sides of a floor slab that has a floor below', () => {
  it('are drawn in a mesh apart from the finished floor and the base cap', () => {
    const group = shellOf(deep(room))

    const sides = meshesDrawing(group, 'exteriorFace')
    const caps = [...meshesDrawing(group, 'top'), ...meshesDrawing(group, 'slabBase')]

    expect(sides.length).toBeGreaterThan(0)
    expect(caps.length).toBeGreaterThan(0)
    expect(sides.filter((mesh) => caps.includes(mesh))).toEqual([])
  })

  it('carry no surface, while the finished floor and the base cap keep the floor', () => {
    const group = shellOf(deep(room))

    const sides = meshesDrawing(group, 'exteriorFace')
    const caps = [...meshesDrawing(group, 'top'), ...meshesDrawing(group, 'slabBase')]

    expect(sides.map((mesh) => mesh.userData.surface)).toEqual(sides.map(() => undefined))
    expect(group.userData.surface).toBeUndefined()
    expect(caps.map((mesh) => mesh.userData.surface)).toEqual(
      caps.map(() => floorPickOf(room).surface),
    )
  })

  it('draw the outside wall role and no finish of the floor', () => {
    const group = buildRoomShell(deep(room), new RecordingProvider())

    const sides = group.children.filter(
      (child): child is THREE.Mesh =>
        child instanceof THREE.Mesh && child.userData.surface === undefined,
    )
    const names = sides.flatMap((mesh) => [mesh.material].flat().map((material) => material.name))

    expect(names.length).toBeGreaterThan(0)
    expect(names).toEqual(names.map(() => materialNameOf('exteriorFace')))
  })

  it('leave no empty material section in the meshes of the slab', () => {
    const sections = slabMeshesOf(shellOf(deep(room))).flatMap((mesh) =>
      materialGroups(mesh.geometry as THREE.BufferGeometry),
    )

    expect(sections.length).toBeGreaterThan(0)
    expect(sections.filter((section) => section.count === 0)).toEqual([])
  })

  it.each([
    ['a plain room', room, fromOutside(WIDE_ROOM)],
    ['a room with a stack through its middle', holed, fromOutside(WIDE_ROOM)],
    ['a room that a stack divides', divided, AROUND_BOTH_PIECES],
  ])('pick the room and no surface from outside %s', (_name, built, sights) => {
    const root = sceneOf(deep(built))

    for (const sight of sights) {
      const picked = pickScene(level(sight, IN_THE_SLAB_MM), root)

      expect(picked, `from ${sight.from.x}, ${sight.from.y}`).toEqual(bandPickOf(built))
    }
  })

  it.each([1000, 5000])(
    'pick no surface at x %i, beside the notch of a stack across the wall',
    (x) => {
      const sight = { from: { x, y: -OUTSIDE_MM }, to: { x, y: 0 } }

      const picked = pickScene(level(sight, IN_THE_SLAB_MM), sceneOf(deep(notched)))

      expect(picked).toEqual(bandPickOf(notched))
    },
  )

  it('stop the ray, so nothing behind them is picked', () => {
    const sight = { from: { x: PROBE.x, y: -OUTSIDE_MM }, to: PROBE }
    const blocker = new THREE.Mesh(
      new THREE.BoxGeometry(BLOCKER_MM, BLOCKER_MM, BLOCKER_MM),
      new THREE.MeshBasicMaterial(),
    )
    blocker.position.copy(worldAt(PROBE, IN_THE_SLAB_MM))
    blocker.userData = { entityId: 'wall:behind', surface: { kind: 'floor', floorId: 'behind' } }
    const root = new THREE.Group().add(sceneOf(deep(room)), blocker)
    root.updateMatrixWorld(true)
    const ray = level(sight, IN_THE_SLAB_MM)

    expect(ray.intersectObject(blocker).length).toBeGreaterThan(0)
    expect(pickScene(ray, root)).toEqual(bandPickOf(room))
  })

  it('pick the upper room and no surface in the scene of a two-story house', () => {
    const storyAt = (id: string, elevation: number) =>
      floorWithWalls(id, elevation, rectangleWalls(id, { x: 0, y: 0 }, WIDE_ROOM))
    const graph = deriveSceneGraph(
      projectOf([storyAt(GROUND, 0), storyAt(UPPER, UPPER_ELEVATION_MM)]),
    )
    const { root } = sceneOnce(graph)
    root.updateMatrixWorld(true)
    const sight = { from: { x: PROBE.x, y: -OUTSIDE_MM }, to: PROBE }

    const picked = pickScene(level(sight, IN_THE_BAND_MM), root)

    expect(picked).toEqual(bandPickOf(roomAt(graph, UPPER, PROBE)))
  })

  it.each([
    ['a plain room', room],
    ['a cut room', holed],
  ])('leave the floor pick on the finished floor of %s, from above', (_name, built) => {
    const picked = pickScene(straight(PROBE, OUTSIDE_MM, 0), sceneOf(deep(built)))

    expect(picked).toEqual(floorPickOf(built))
  })

  it('leave the floor pick on the base cap, from below', () => {
    const below = -DEEP_SLAB_MM - OUTSIDE_MM

    const picked = pickScene(straight(PROBE, below, 0), sceneOf(deep(room)))

    expect(picked).toEqual(floorPickOf(room))
  })

  it('stay where they were, with one inset face along each edge and no face added', () => {
    const meshes = slabMeshesOf(shellOf(deep(room)))

    const vertices = meshes.reduce(
      (total, mesh) => total + mesh.geometry.getAttribute('position').count,
      0,
    )

    expect(vertices).toBe(VERTICES_OF_A_BOX)
    for (const built of [room, holed, notched, divided]) {
      expect(sideFaceMismatches(deep(built))).toEqual([])
    }
  })
})

describe('the walls of a chimney cut through a slab that has a floor below', () => {
  it.each([
    [
      'around a hole through the middle',
      holed,
      outFrom(WIDE_ROOM_CENTER, [WEST, EAST, MINUS_Y, PLUS_Y]),
    ],
    ['along a notch across a wall', notched, outFrom(NOTCH_CENTER, [WEST, EAST, PLUS_Y])],
    ['across a room that a stack divides', divided, outFrom(DIVIDER_CENTER, [MINUS_Y, PLUS_Y])],
    [
      'around an interior court',
      courtAndNotch,
      outFrom(COURT_CENTER, [WEST, EAST, MINUS_Y, PLUS_Y]),
    ],
  ])('still pick the floor %s', (_name, built, sights) => {
    const root = sceneOf(deep(built))

    for (const sight of sights) {
      const picked = pickScene(level(sight, IN_THE_SLAB_MM), root)

      expect(picked, `toward ${sight.to.x}, ${sight.to.y}`).toEqual(floorPickOf(built))
    }
  })
})

describe('the sides of the lowest floor slab', () => {
  it('are drawn in the mesh of the finished floor', () => {
    const group = shellOf(room)

    expect(meshesDrawing(group, 'exteriorFace')).toEqual(meshesDrawing(group, 'top'))
  })

  it('pick the floor from outside', () => {
    const root = sceneOf(room)

    for (const sight of fromOutside(WIDE_ROOM)) {
      const picked = pickScene(level(sight, IN_THE_PLACEHOLDER_SLAB_MM), root)

      expect(picked, `from ${sight.from.x}, ${sight.from.y}`).toEqual(floorPickOf(room))
    }
  })
})
