import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildRoomShell } from './room-builder'
import { sectionsOf, slabMeshesOf } from './room-cut-test-support'
import { SIDE_FACE_INSET_MM } from './room-side-face-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { materialGroups, readIndex, readNormals, readPositions } from '../testing'
import {
  colorFromHex,
  floorSlabThickness,
  roomSurfaceRef,
  solidTreatment,
  surfaceKey,
} from '../../core'
import type { RoomSceneNode, Vector3 } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3000
const CEILING_HEIGHT = 2600
const PRECISION = 3
const PRECISION_5 = 5
const FLOOR_DATUM_Y = 0
const ORIGIN = 0

const HOLE_MIN = 1000
const HOLE_MAX = 2000
// Plan y maps to world -z, so the cap samples take a negated z.
const HOLE_CENTROID = { x: 1500, z: -1500 }
const RING_SAMPLE = { x: 500, z: -500 }

const RECTANGLE = [
  { x: ORIGIN, y: ORIGIN },
  { x: ROOM_WIDTH, y: ORIGIN },
  { x: ROOM_WIDTH, y: ROOM_DEPTH },
  { x: ORIGIN, y: ROOM_DEPTH },
]

const HOLE = [
  { x: HOLE_MIN, y: HOLE_MIN },
  { x: HOLE_MAX, y: HOLE_MIN },
  { x: HOLE_MAX, y: HOLE_MAX },
  { x: HOLE_MIN, y: HOLE_MAX },
]

interface Point2D {
  x: number
  z: number
}

interface Triangle2D {
  a: Point2D
  b: Point2D
  c: Point2D
}

// Barycentric-style containment via consistent signs of the edge cross products.
// The cap sample points sit well inside or outside their triangles, so the
// Float32 geometry precision does not put any of them on an edge.
function pointInTriangle2D(p: Point2D, triangle: Triangle2D): boolean {
  const cross = (o: Point2D, u: Point2D, v: Point2D): number =>
    (u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x)
  const d1 = cross(p, triangle.a, triangle.b)
  const d2 = cross(p, triangle.b, triangle.c)
  const d3 = cross(p, triangle.c, triangle.a)
  const hasNegative = d1 < 0 || d2 < 0 || d3 < 0
  const hasPositive = d1 > 0 || d2 > 0 || d3 > 0
  return !(hasNegative && hasPositive)
}

function rectangularRoom(overrides: Partial<RoomSceneNode> = {}): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: 'g',
    polygon: RECTANGLE,
    clearPolygon: RECTANGLE,
    area: ROOM_WIDTH * ROOM_DEPTH,
    ...overrides,
  })
}

function meshesOf(group: THREE.Object3D): THREE.Mesh[] {
  const meshes: THREE.Mesh[] = []
  group.traverse((object) => {
    if (object instanceof THREE.Mesh) meshes.push(object)
  })
  return meshes
}

// The floor slab is the only surface carrying an upward `top` cap.
function findFloorSlab(group: THREE.Object3D): THREE.Mesh | undefined {
  return meshesOf(group).find(
    (mesh) =>
      Array.isArray(mesh.material) && mesh.material.some((material) => material.name === 'top'),
  )
}

// The slab geometry is non-indexed, so a material group's triangles are the
// positions in [start, start + count) taken three vertices at a time. A
// top-cap vertex at world (x, 0, z) maps back to plan point (x, z).
function topCapTriangles(mesh: THREE.Mesh): Triangle2D[] {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const materials = mesh.material as THREE.Material[]
  const cap = materialGroups(geometry).find((g) => materials[g.materialIndex]?.name === 'top')
  if (cap === undefined) return []

  const capPoints: Point2D[] = readPositions(geometry)
    .slice(cap.start, cap.start + cap.count)
    .map((vertex) => ({ x: vertex.x, z: vertex.z }))

  const triangles: Triangle2D[] = []
  const verticesPerTriangle = 3
  for (let i = 0; i + verticesPerTriangle <= capPoints.length; i += verticesPerTriangle) {
    const [a, b, c] = capPoints.slice(i, i + verticesPerTriangle)
    if (a !== undefined && b !== undefined && c !== undefined) triangles.push({ a, b, c })
  }
  return triangles
}

describe('buildRoomShell', () => {
  it('returns a room group carrying the room id with a floor slab hanging below the finished floor', () => {
    const node = rectangularRoom()

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    expect(group).toBeInstanceOf(THREE.Group)
    expect(group.name).toBe('room:r1')
    expect(group.userData.entityId).toBe('room:r1')

    // Measure the floor slab specifically (the group also holds the ceiling),
    // selecting it as the only surface that carries an upward `top` cap.
    const slab = meshesOf(group).find(
      (mesh) =>
        Array.isArray(mesh.material) && mesh.material.some((material) => material.name === 'top'),
    )
    expect(slab).toBeDefined()

    const aabb = new THREE.Box3().setFromObject(slab as THREE.Mesh)
    expect(aabb.min.x).toBeCloseTo(ORIGIN, PRECISION)
    expect(aabb.max.x).toBeCloseTo(ROOM_WIDTH, PRECISION)
    // Plan y in [0, ROOM_DEPTH] maps to world z in [-ROOM_DEPTH, 0].
    expect(aabb.min.z).toBeCloseTo(-ROOM_DEPTH, PRECISION)
    expect(aabb.max.z).toBeCloseTo(ORIGIN, PRECISION)
    expect(aabb.max.y).toBeCloseTo(FLOOR_DATUM_Y, PRECISION)
    expect(aabb.min.y).toBeCloseTo(-floorSlabThickness(), PRECISION)
  })

  it('groups the floor slab faces into top, slabBase, and exteriorFace surfaces covering every triangle', () => {
    const node = rectangularRoom()

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    // The slab may be more than one mesh, so the roles are collected over all of them.
    const slabMeshes = slabMeshesOf(group)
    const drawnRoles = new Set(slabMeshes.flatMap(sectionsOf).map((section) => section.role))

    expect([...drawnRoles].sort()).toEqual(['exteriorFace', 'slabBase', 'top'])
    expect(drawnRoles.has('reveal')).toBe(false)

    for (const mesh of slabMeshes) {
      const geometry = mesh.geometry as THREE.BufferGeometry
      const index = readIndex(geometry)
      const totalTriangleVertices = index.length > 0 ? index.length : readPositions(geometry).length
      const covered = sectionsOf(mesh).reduce((sum, section) => sum + section.count, 0)
      expect(covered).toBe(totalTriangleVertices)
    }
  })

  it('winds the floor slab faces so role normals tie to the foundation orientation rule', () => {
    const node = rectangularRoom()

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const sections = slabMeshesOf(group).flatMap(sectionsOf)

    // The slab geometry is non-indexed, so the first vertex's normal of a role's
    // group stands for the role's facing.
    const roleNormal = (role: string): Vector3 | undefined =>
      sections.find((section) => section.role === role)?.normals[0]

    const top = roleNormal('top')
    expect(top).toBeDefined()
    expect(top?.x).toBeCloseTo(0, PRECISION_5)
    expect(top?.y).toBeCloseTo(1, PRECISION_5)
    expect(top?.z).toBeCloseTo(0, PRECISION_5)

    // The base cap faces down, over the whole footprint, the inset above the foot of the slab.
    const base = sections.filter((section) => section.role === 'slabBase')
    const baseNormals = base.flatMap((section) => section.normals)
    expect(baseNormals.length).toBeGreaterThan(0)
    for (const normal of baseNormals) {
      expect(normal.x).toBeCloseTo(0, PRECISION_5)
      expect(normal.y).toBeCloseTo(-1, PRECISION_5)
      expect(normal.z).toBeCloseTo(0, PRECISION_5)
    }
    const baseBox = new THREE.Box3().setFromPoints(
      base.flatMap((section) => section.positions).map(({ x, y, z }) => new THREE.Vector3(x, y, z)),
    )
    const baseHeight = SIDE_FACE_INSET_MM - floorSlabThickness()
    expect(baseBox.min.y).toBeCloseTo(baseHeight, PRECISION)
    expect(baseBox.max.y).toBeCloseTo(baseHeight, PRECISION)
    expect(baseBox.min.x).toBeCloseTo(ORIGIN, PRECISION)
    expect(baseBox.max.x).toBeCloseTo(ROOM_WIDTH, PRECISION)
    // Plan y in [0, ROOM_DEPTH] maps to world z in [-ROOM_DEPTH, 0].
    expect(baseBox.min.z).toBeCloseTo(-ROOM_DEPTH, PRECISION)
    expect(baseBox.max.z).toBeCloseTo(ORIGIN, PRECISION)

    const side = roleNormal('exteriorFace')
    expect(side).toBeDefined()
    const sideNormal = side ?? { x: 0, y: 0, z: 0 }
    // The vertical sides carry a horizontal normal: y is flat, pointing along x or z.
    expect(sideNormal.y).toBeCloseTo(0, PRECISION_5)
    expect(Math.hypot(sideNormal.x, sideNormal.z)).toBeCloseTo(1, PRECISION_5)
  })

  it('hangs a downward-facing base-role ceiling plane over the room at the ceiling height', () => {
    const node = rectangularRoom({ ceilingHeight: CEILING_HEIGHT })

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const meshes = meshesOf(group)

    // The floor slab sits below the finished floor; the ceiling is the only
    // surface lifted up to the ceiling height, so select it by its world AABB.
    const ceiling = meshes.find((mesh) => {
      const box = new THREE.Box3().setFromObject(mesh)
      return Math.abs(box.min.y - CEILING_HEIGHT) < 1
    })
    expect(ceiling).toBeDefined()
    const ceilingMesh = ceiling as THREE.Mesh

    const ceilingBox = new THREE.Box3().setFromObject(ceilingMesh)
    // A flat horizontal plane: no thickness, both faces at the ceiling height.
    expect(ceilingBox.min.y).toBeCloseTo(CEILING_HEIGHT, PRECISION)
    expect(ceilingBox.max.y).toBeCloseTo(CEILING_HEIGHT, PRECISION)
    // It spans the room's clear polygon in x and z (plan y maps to world -z).
    expect(ceilingBox.min.x).toBeCloseTo(ORIGIN, PRECISION)
    expect(ceilingBox.max.x).toBeCloseTo(ROOM_WIDTH, PRECISION)
    expect(ceilingBox.min.z).toBeCloseTo(-ROOM_DEPTH, PRECISION)
    expect(ceilingBox.max.z).toBeCloseTo(ORIGIN, PRECISION)

    const geometry = ceilingMesh.geometry as THREE.BufferGeometry
    const normals = readNormals(geometry)
    // The single-sided ceiling faces world -Y, down into the room.
    const ceilingNormal = normals[0]
    expect(ceilingNormal).toBeDefined()
    expect(ceilingNormal?.x).toBeCloseTo(0, PRECISION_5)
    expect(ceilingNormal?.y).toBeCloseTo(-1, PRECISION_5)
    expect(ceilingNormal?.z).toBeCloseTo(0, PRECISION_5)

    // Its one drawn surface role is `base`, which the slab's downward face does not share.
    const ceilingMaterials = Array.isArray(ceilingMesh.material)
      ? ceilingMesh.material
      : [ceilingMesh.material]
    const groups = materialGroups(geometry)
    const drawnRoles =
      groups.length > 0
        ? new Set(groups.map((g) => ceilingMaterials[g.materialIndex]?.name))
        : new Set(ceilingMaterials.map((material) => material.name))
    expect([...drawnRoles]).toEqual(['base'])
  })

  it('cuts an interior void out of the floor slab top cap while covering the surrounding ring', () => {
    const node = rectangularRoom({ holes: [HOLE] })

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const slab = findFloorSlab(group)
    expect(slab).toBeDefined()

    const triangles = topCapTriangles(slab as THREE.Mesh)

    // The void is cut: no cap triangle covers the hole's centroid.
    expect(triangles.some((t) => pointInTriangle2D(HOLE_CENTROID, t))).toBe(false)
    // The solid ring around the void stays covered.
    expect(triangles.some((t) => pointInTriangle2D(RING_SAMPLE, t))).toBe(true)
  })
})

describe('buildRoomShell floor slab under the walls', () => {
  const OUTSET = 100
  const OUTER = [
    { x: ORIGIN - OUTSET, y: ORIGIN - OUTSET },
    { x: ROOM_WIDTH + OUTSET, y: ORIGIN - OUTSET },
    { x: ROOM_WIDTH + OUTSET, y: ROOM_DEPTH + OUTSET },
    { x: ORIGIN - OUTSET, y: ROOM_DEPTH + OUTSET },
  ]

  it('builds the floor slab out to the outer polygon when present', () => {
    const node = rectangularRoom({ outerPolygon: OUTER })

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const slab = findFloorSlab(group)
    expect(slab).toBeDefined()

    const aabb = new THREE.Box3().setFromObject(slab as THREE.Mesh)
    // The slab footprint reaches the outer rectangle at the wall outer faces
    // (plan y maps to world -z).
    expect(aabb.min.x).toBeCloseTo(ORIGIN - OUTSET, PRECISION)
    expect(aabb.max.x).toBeCloseTo(ROOM_WIDTH + OUTSET, PRECISION)
    expect(aabb.min.z).toBeCloseTo(-(ROOM_DEPTH + OUTSET), PRECISION)
    expect(aabb.max.z).toBeCloseTo(-(ORIGIN - OUTSET), PRECISION)
    // Widening the footprint does not move either cap in Y.
    expect(aabb.max.y).toBeCloseTo(FLOOR_DATUM_Y, PRECISION)
    expect(aabb.min.y).toBeCloseTo(-floorSlabThickness(), PRECISION)
  })

  it('keeps the ceiling over the clear polygon even when the slab extends outward', () => {
    const node = rectangularRoom({ outerPolygon: OUTER, ceilingHeight: CEILING_HEIGHT })

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    // The ceiling is the only surface lifted up to the ceiling height.
    const ceiling = meshesOf(group).find((mesh) => {
      const box = new THREE.Box3().setFromObject(mesh)
      return Math.abs(box.min.y - CEILING_HEIGHT) < 1
    })
    expect(ceiling).toBeDefined()

    const ceilingBox = new THREE.Box3().setFromObject(ceiling as THREE.Mesh)
    // The ceiling spans the clear polygon, not the wider outer one (plan y maps to world -z).
    expect(ceilingBox.min.x).toBeCloseTo(ORIGIN, PRECISION)
    expect(ceilingBox.max.x).toBeCloseTo(ROOM_WIDTH, PRECISION)
    expect(ceilingBox.min.z).toBeCloseTo(-ROOM_DEPTH, PRECISION)
    expect(ceilingBox.max.z).toBeCloseTo(ORIGIN, PRECISION)
  })

  it('falls back to the clear polygon for the slab when no outer polygon is given', () => {
    const node = rectangularRoom()

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const slab = findFloorSlab(group)
    expect(slab).toBeDefined()

    const aabb = new THREE.Box3().setFromObject(slab as THREE.Mesh)
    expect(aabb.min.x).toBeCloseTo(ORIGIN, PRECISION)
    expect(aabb.max.x).toBeCloseTo(ROOM_WIDTH, PRECISION)
    // Plan y in [0, ROOM_DEPTH] maps to world z in [-ROOM_DEPTH, 0].
    expect(aabb.min.z).toBeCloseTo(-ROOM_DEPTH, PRECISION)
    expect(aabb.max.z).toBeCloseTo(ORIGIN, PRECISION)
  })
})

describe('buildRoomShell surface paint', () => {
  it('paints the floor slab top from the paint store', () => {
    const node = rectangularRoom()
    const hex = '#aa5500'
    const ref = { kind: 'floor', floorId: node.floorId } as const
    const paint = { [surfaceKey(ref)]: solidTreatment(colorFromHex(hex), 'matte') }

    const group = buildRoomShell(node, new PhysicalMaterialProvider({ paint }))

    const slab = findFloorSlab(group) as THREE.Mesh
    const top = (slab.material as THREE.Material[]).find(
      (material) => material.name === 'top',
    ) as THREE.MeshStandardMaterial
    expect(top.color.equals(new THREE.Color(hex))).toBe(true)
  })

  it('tags the floor slab with its floor surface ref so a 3D pick can target it', () => {
    const node = rectangularRoom()

    const group = buildRoomShell(node, new NeutralMaterialProvider())

    const slab = findFloorSlab(group) as THREE.Mesh
    expect(slab.userData.surface).toEqual(roomSurfaceRef('room-floor', node))
  })

  it('paints the ceiling from the paint store', () => {
    const node = rectangularRoom({ ceilingHeight: CEILING_HEIGHT })
    const hex = '#225588'
    const ref = { kind: 'ceiling', floorId: node.floorId } as const
    const paint = { [surfaceKey(ref)]: solidTreatment(colorFromHex(hex), 'matte') }

    const group = buildRoomShell(node, new PhysicalMaterialProvider({ paint }))

    const ceiling = meshesOf(group).find(
      (mesh) => !Array.isArray(mesh.material) && (mesh.material as THREE.Material).name === 'base',
    ) as THREE.Mesh
    expect(
      (ceiling.material as THREE.MeshStandardMaterial).color.equals(new THREE.Color(hex)),
    ).toBe(true)
  })
})
