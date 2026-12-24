import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, RoomSceneNode, SurfaceRef } from '../../core'
import type {
  MaterialProvider,
  SurfaceImagePlacement,
  SurfaceRole,
} from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readPositions } from '../testing'

import { buildRoomShell } from './room-builder'
import { WIDE_ROOM, WIDE_ROOM_CENTER, stackAt } from '../../core/scene/room-cut-test-support'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { roomWith as derivedRoomWith } from './room-cut-test-support'

const TILE = 600
const CEILING_TILE = 400
const PRECISION = 5
const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3000
const HOLE_MIN = 1000
const HOLE_MAX = 2000
const FLOOR_ELEVATION = 3000

const RECTANGLE: Point[] = [
  { x: 0, y: 0 },
  { x: ROOM_WIDTH, y: 0 },
  { x: ROOM_WIDTH, y: ROOM_DEPTH },
  { x: 0, y: ROOM_DEPTH },
]

const HOLE: Point[] = [
  { x: HOLE_MIN, y: HOLE_MIN },
  { x: HOLE_MAX, y: HOLE_MIN },
  { x: HOLE_MAX, y: HOLE_MAX },
  { x: HOLE_MIN, y: HOLE_MAX },
]

const roomWith = (holes?: Point[][]): RoomSceneNode =>
  sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: 'g',
    polygon: RECTANGLE,
    clearPolygon: RECTANGLE,
    area: ROOM_WIDTH * ROOM_DEPTH,
    ...(holes === undefined ? {} : { holes }),
  })

const placementOf = (tile: number): SurfaceImagePlacement => ({
  tileSize: { width: tile, height: tile },
  rotationDeg: 0,
  floorElevation: FLOOR_ELEVATION,
})

/**
 * Lays a 600 x 600 image on the floor top and a 400 x 400 image on the ceiling
 * underside. It answers only for those two role and surface pairs, and each can
 * be switched off.
 */
class RoomImageProvider extends NeutralMaterialProvider implements MaterialProvider {
  constructor(
    private readonly surfaces: { floor: boolean; ceiling: boolean } = {
      floor: true,
      ceiling: true,
    },
  ) {
    super()
  }

  placement(role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    if (this.surfaces.floor && role === 'top' && ref?.kind === 'room-floor')
      return placementOf(TILE)
    if (this.surfaces.ceiling && role === 'base' && ref?.kind === 'room-ceiling') {
      return placementOf(CEILING_TILE)
    }
    return undefined
  }
}

const meshOf = (group: THREE.Group, kind: 'floor' | 'ceiling'): THREE.Mesh => {
  const mesh = group.children.find(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && (child.userData.surface as SurfaceRef).kind === `room-${kind}`,
  )
  if (mesh === undefined) throw new Error(`the room has no ${kind} mesh`)
  return mesh
}

const uvOf = (mesh: THREE.Mesh): THREE.BufferAttribute => {
  const uv = (mesh.geometry as THREE.BufferGeometry).getAttribute('uv')
  if (uv === undefined) throw new Error('the mesh has no uv attribute')
  return uv as THREE.BufferAttribute
}

/** The plan point of a world vertex: the world position is (x, height, -y). */
const planOf = (world: { x: number; z: number }): Point => ({ x: world.x, y: -world.z })

describe('room surface texture coordinates', () => {
  it('the floor top follows plan x and y in tiles', () => {
    const slab = meshOf(buildRoomShell(roomWith(), new RoomImageProvider()), 'floor')
    const geometry = slab.geometry as THREE.BufferGeometry
    const uv = uvOf(slab)
    const topGroup = materialGroups(geometry).find(
      (group) => (slab.material as THREE.Material[])[group.materialIndex]?.name === 'top',
    )
    if (topGroup === undefined) throw new Error('the slab has no top')
    const positions = readPositions(geometry)

    expect(uv.itemSize).toBe(2)
    expect(uv.count).toBe(geometry.getAttribute('position').count)
    for (let index = topGroup.start; index < topGroup.start + topGroup.count; index += 1) {
      const plan = planOf(positions[index]!)
      expect(uv.getX(index)).toBeCloseTo(plan.x / TILE, PRECISION)
      expect(uv.getY(index)).toBeCloseTo(plan.y / TILE, PRECISION)
    }
    const farCorner = positions.findIndex(
      (position) => position.x === ROOM_WIDTH && position.z === -ROOM_DEPTH,
    )
    expect(uv.getX(farCorner)).toBeCloseTo(ROOM_WIDTH / TILE, PRECISION)
    expect(uv.getY(farCorner)).toBeCloseTo(ROOM_DEPTH / TILE, PRECISION)
  })

  it('the ceiling mirrors the first axis', () => {
    const ceiling = meshOf(buildRoomShell(roomWith(), new RoomImageProvider()), 'ceiling')
    const uv = uvOf(ceiling)
    const positions = readPositions(ceiling.geometry as THREE.BufferGeometry)

    expect(uv.count).toBe(positions.length)
    positions.forEach((position, index) => {
      const plan = planOf(position)
      expect(uv.getX(index)).toBeCloseTo(-plan.x / CEILING_TILE, PRECISION)
      expect(uv.getY(index)).toBeCloseTo(plan.y / CEILING_TILE, PRECISION)
    })
    const farCorner = positions.findIndex(
      (position) => position.x === ROOM_WIDTH && position.z === -ROOM_DEPTH,
    )
    expect(uv.getX(farCorner)).toBeCloseTo(-ROOM_WIDTH / CEILING_TILE, PRECISION)
  })

  it('a room with a hole keeps the mapping', () => {
    const group = buildRoomShell(roomWith([HOLE]), new RoomImageProvider())

    for (const [kind, firstAxisSign, tile] of [
      ['floor', 1, TILE],
      ['ceiling', -1, CEILING_TILE],
    ] as const) {
      const mesh = meshOf(group, kind)
      const uv = uvOf(mesh)
      const positions = readPositions(mesh.geometry as THREE.BufferGeometry)
      const holeVertex = positions.findIndex(
        (position) => position.x === HOLE_MIN && position.z === -HOLE_MIN,
      )

      expect(holeVertex).toBeGreaterThanOrEqual(0)
      expect(uv.getX(holeVertex)).toBeCloseTo((firstAxisSign * HOLE_MIN) / tile, PRECISION)
      expect(uv.getY(holeVertex)).toBeCloseTo(HOLE_MIN / tile, PRECISION)
    }
  })

  it('the slab sides and base get zero coordinates', () => {
    const slab = meshOf(buildRoomShell(roomWith(), new RoomImageProvider()), 'floor')
    const uv = uvOf(slab)
    const materials = slab.material as THREE.Material[]
    const unimaged = materialGroups(slab.geometry as THREE.BufferGeometry).filter(
      (group) => materials[group.materialIndex]?.name !== 'top',
    )

    expect(unimaged.length).toBeGreaterThan(0)
    for (const group of unimaged) {
      for (let index = group.start; index < group.start + group.count; index += 1) {
        expect(uv.getX(index)).toBe(0)
        expect(uv.getY(index)).toBe(0)
      }
    }
  })

  it('a room with no image has no uv attribute', () => {
    const group = buildRoomShell(roomWith(), new NeutralMaterialProvider())

    for (const kind of ['floor', 'ceiling'] as const) {
      const geometry = meshOf(group, kind).geometry as THREE.BufferGeometry
      expect(geometry.getAttribute('uv')).toBeUndefined()
    }
  })

  it('a room whose only image is on the floor gives the ceiling no uv attribute', () => {
    const group = buildRoomShell(roomWith(), new RoomImageProvider({ floor: true, ceiling: false }))

    expect(uvOf(meshOf(group, 'floor')).count).toBeGreaterThan(0)
    expect(
      (meshOf(group, 'ceiling').geometry as THREE.BufferGeometry).getAttribute('uv'),
    ).toBeUndefined()
  })

  it('a room whose only image is on the ceiling gives the floor no uv attribute', () => {
    const group = buildRoomShell(roomWith(), new RoomImageProvider({ floor: false, ceiling: true }))

    expect(uvOf(meshOf(group, 'ceiling')).count).toBeGreaterThan(0)
    expect(
      (meshOf(group, 'floor').geometry as THREE.BufferGeometry).getAttribute('uv'),
    ).toBeUndefined()
  })
})

/** The coordinates of each vertex of the surface, by the plan point of the vertex. */
function uvByPlanPoint(
  room: RoomSceneNode,
  kind: 'floor' | 'ceiling',
): Map<string, readonly [number, number]> {
  const mesh = meshOf(buildRoomShell(room, new RoomImageProvider()), kind)
  const geometry = mesh.geometry as THREE.BufferGeometry
  const uv = uvOf(mesh)
  const materials = mesh.material as THREE.Material[]
  const surfaceVertices = materialGroups(geometry)
    .filter((group) => kind === 'ceiling' || materials[group.materialIndex]?.name === 'top')
    .flatMap((group) => Array.from({ length: group.count }, (_, offset) => group.start + offset))
  const positions = readPositions(geometry)
  return new Map(
    surfaceVertices.map((index) => {
      const plan = planOf(positions[index]!)
      return [`${plan.x},${plan.y}`, [uv.getX(index), uv.getY(index)] as const]
    }),
  )
}

describe('room surface texture coordinates of a room that a stack cuts', () => {
  const uncut = derivedRoomWith(WIDE_ROOM, [])
  const cut = derivedRoomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)])
  const OUTER_CORNER = '-57,-57'
  const CLEAR_CORNER = '57,57'

  it.each([
    { kind: 'floor', corner: OUTER_CORNER, sign: 1, tile: TILE },
    { kind: 'ceiling', corner: CLEAR_CORNER, sign: -1, tile: CEILING_TILE },
  ] as const)(
    'the $kind gives a vertex that the cut and the uncut room share the same coordinates',
    ({ kind, corner, sign, tile }) => {
      const shared = uvByPlanPoint(cut, kind).get(corner)

      expect(shared).toBeDefined()
      expect(shared).toEqual(uvByPlanPoint(uncut, kind).get(corner))
      const [x, y] = corner.split(',').map(Number) as [number, number]
      expect(shared![0]).toBeCloseTo((sign * x) / tile, PRECISION)
      expect(shared![1]).toBeCloseTo(y / tile, PRECISION)
    },
  )

  it.each([
    { kind: 'floor', sign: 1, tile: TILE },
    { kind: 'ceiling', sign: -1, tile: CEILING_TILE },
  ] as const)(
    'the $kind follows the plan point of every vertex around the stack',
    ({ kind, sign, tile }) => {
      const vertices = [...uvByPlanPoint(cut, kind)]

      expect(vertices.length).toBeGreaterThan(4)
      for (const [key, [u, v]] of vertices) {
        const [x, y] = key.split(',').map(Number) as [number, number]
        expect(u).toBeCloseTo((sign * x) / tile, PRECISION)
        expect(v).toBeCloseTo(y / tile, PRECISION)
      }
    },
  )
})
