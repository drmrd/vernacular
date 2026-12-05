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

const TILE = 600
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

const roomWith = (holes?: Point[][]): RoomSceneNode => ({
  id: 'room:r1',
  kind: 'room',
  floorId: 'g',
  polygon: RECTANGLE,
  clearPolygon: RECTANGLE,
  area: ROOM_WIDTH * ROOM_DEPTH,
  ...(holes === undefined ? {} : { holes }),
})

/** A provider that lays a 600 x 600 image on the floor top and the ceiling plane. */
class RoomImageProvider extends NeutralMaterialProvider implements MaterialProvider {
  placement(_role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    const imaged = ref?.kind === 'floor' || ref?.kind === 'ceiling'
    return imaged
      ? { tileSize: { width: TILE, height: TILE }, rotationDeg: 0, floorElevation: FLOOR_ELEVATION }
      : undefined
  }
}

const meshOf = (group: THREE.Group, kind: 'floor' | 'ceiling'): THREE.Mesh => {
  const mesh = group.children.find(
    (child): child is THREE.Mesh =>
      child instanceof THREE.Mesh && (child.userData.surface as SurfaceRef).kind === kind,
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
      expect(uv.getX(index)).toBeCloseTo(-plan.x / TILE, PRECISION)
      expect(uv.getY(index)).toBeCloseTo(plan.y / TILE, PRECISION)
    })
    const farCorner = positions.findIndex(
      (position) => position.x === ROOM_WIDTH && position.z === -ROOM_DEPTH,
    )
    expect(uv.getX(farCorner)).toBeCloseTo(-ROOM_WIDTH / TILE, PRECISION)
  })

  it('a room with a hole keeps the mapping', () => {
    const group = buildRoomShell(roomWith([HOLE]), new RoomImageProvider())

    for (const [kind, firstAxisSign] of [
      ['floor', 1],
      ['ceiling', -1],
    ] as const) {
      const mesh = meshOf(group, kind)
      const uv = uvOf(mesh)
      const positions = readPositions(mesh.geometry as THREE.BufferGeometry)
      const holeVertex = positions.findIndex(
        (position) => position.x === HOLE_MIN && position.z === -HOLE_MIN,
      )

      expect(holeVertex).toBeGreaterThanOrEqual(0)
      expect(uv.getX(holeVertex)).toBeCloseTo((firstAxisSign * HOLE_MIN) / TILE, PRECISION)
      expect(uv.getY(holeVertex)).toBeCloseTo(HOLE_MIN / TILE, PRECISION)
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
})
