import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, PorchSceneNode } from '../../core'

import { samplePorchNode } from './porch-node-test-support'
import { buildPorchSupports } from './porch-support-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { PRECISION } from './roof-node-test-support'
import { meshesOf } from './wall-test-support'

const DECK_BOTTOM = -600
const GRADE = -1200
const COLUMN_WIDTH = 150
const PIER_WIDTH = 300
const SAMPLE_COLUMN_COUNT = 6
const RAISED_PIER_HEIGHT = 750
const RAISED_PIER_TOP = 300
const ROUND_SIDES = 24
const TURNED_AXIS: Point = { x: Math.cos(Math.PI / 6), y: Math.sin(Math.PI / 6) }

/** A vertex as plan x, plan y, and height; plan y runs along negative world z. */
interface PlanVertex {
  x: number
  y: number
  height: number
}

const planVerticesOf = (mesh: THREE.Mesh): PlanVertex[] => {
  mesh.updateWorldMatrix(true, false)
  const attribute = mesh.geometry.getAttribute('position')
  return Array.from({ length: attribute.count }, (_, vertex) => {
    const world = new THREE.Vector3().fromBufferAttribute(attribute, vertex)
    world.applyMatrix4(mesh.matrixWorld)
    return { x: world.x, y: 0 - world.z, height: world.y }
  })
}

const heightRangeOf = (mesh: THREE.Mesh): [number, number] => {
  const heights = planVerticesOf(mesh).map(({ height }) => height)
  return [Math.min(...heights), Math.max(...heights)]
}

/** The middle of the plan bounds of a mesh. */
const planCenterOf = (mesh: THREE.Mesh): Point => {
  const vertices = planVerticesOf(mesh)
  const middleOf = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2
  return { x: middleOf(vertices.map(({ x }) => x)), y: middleOf(vertices.map(({ y }) => y)) }
}

const distanceBetween = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

const nearestMesh = (meshes: THREE.Mesh[], center: Point): THREE.Mesh => {
  const nearest = [...meshes].sort(
    (a, b) => distanceBetween(planCenterOf(a), center) - distanceBetween(planCenterOf(b), center),
  )[0]
  if (nearest === undefined) throw new Error('no mesh to match')
  return nearest
}

interface BoxFootprint {
  center: Point
  width: number
  axis: Point
}

/** The eight corners of a box `width` square, turned to `axis`, between two heights. */
const boxCorners = (
  { center, width, axis }: BoxFootprint,
  [bottom, top]: [number, number],
): PlanVertex[] => {
  const half = width / 2
  return [bottom, top].flatMap((height) =>
    [-half, half].flatMap((along) =>
      [-half, half].map((across) => ({
        x: center.x + axis.x * along - axis.y * across,
        y: center.y + axis.y * along + axis.x * across,
        height,
      })),
    ),
  )
}

const distanceBetweenVertices = (a: PlanVertex, b: PlanVertex): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.height - b.height)

const nearestDistance = (vertex: PlanVertex, among: PlanVertex[]): number =>
  Math.min(...among.map((other) => distanceBetweenVertices(vertex, other)))

/** Every vertex sits on a corner and every corner has a vertex: the mesh is that box. */
const expectBoxAt = (mesh: THREE.Mesh, corners: PlanVertex[]): void => {
  const vertices = planVerticesOf(mesh)
  for (const vertex of vertices) {
    expect(nearestDistance(vertex, corners)).toBeCloseTo(0, PRECISION)
  }
  for (const corner of corners) {
    expect(nearestDistance(corner, vertices)).toBeCloseTo(0, PRECISION)
  }
}

const meshesDrawnWith = (group: THREE.Group, name: string): THREE.Mesh[] =>
  meshesOf(group).filter((mesh) => (mesh.material as THREE.Material).name === name)

const columnMeshesOf = (group: THREE.Group, node: PorchSceneNode): THREE.Mesh[] =>
  meshesDrawnWith(group, materialNameOf('trim', node.surfaces.columns))

const pierMeshesOf = (group: THREE.Group, node: PorchSceneNode): THREE.Mesh[] =>
  meshesDrawnWith(group, materialNameOf('masonry', node.surfaces.piers))

const build = (node: PorchSceneNode): THREE.Group =>
  buildPorchSupports(node, new RecordingProvider())

describe('buildPorchSupports columns', () => {
  it('builds one column mesh for each column of the porch', () => {
    const node = samplePorchNode()

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(node.columns).toHaveLength(SAMPLE_COLUMN_COUNT)
    expect(columnMeshesOf(group, node)).toHaveLength(SAMPLE_COLUMN_COUNT)
  })

  it('builds each column as a box 150 mm square from its bottom to its top, on its position', () => {
    const node = samplePorchNode()
    const meshes = columnMeshesOf(build(node), node)

    for (const column of node.columns) {
      expect(column.width).toBe(COLUMN_WIDTH)
      expectBoxAt(
        nearestMesh(meshes, column.position),
        boxCorners({ center: column.position, width: COLUMN_WIDTH, axis: node.axis }, [
          column.bottom,
          column.top,
        ]),
      )
    }
  })

  it('turns the sides of each column to the axis of the porch', () => {
    const node = samplePorchNode()
    node.axis = TURNED_AXIS
    const meshes = columnMeshesOf(build(node), node)

    for (const column of node.columns) {
      expectBoxAt(
        nearestMesh(meshes, column.position),
        boxCorners({ center: column.position, width: COLUMN_WIDTH, axis: TURNED_AXIS }, [
          column.bottom,
          column.top,
        ]),
      )
    }
  })

  it('draws each column with the trim role of the columns surface and carries that surface', () => {
    const node = samplePorchNode()

    for (const mesh of columnMeshesOf(build(node), node)) {
      expect((mesh.material as THREE.Material).name).toBe(
        materialNameOf('trim', node.surfaces.columns),
      )
      expect(mesh.userData.surface).toEqual(node.surfaces.columns)
    }
  })

  it('builds no column whose top is not above its bottom', () => {
    const node = samplePorchNode()
    node.columns[0]!.top = node.columns[0]!.bottom
    node.columns[1]!.top = node.columns[1]!.bottom - 1

    expect(columnMeshesOf(build(node), node)).toHaveLength(SAMPLE_COLUMN_COUNT - 2)
  })
})

describe('buildPorchSupports round columns', () => {
  const roundNode = (): PorchSceneNode =>
    samplePorchNode({
      supports: {
        shape: 'round',
        columnWidth: COLUMN_WIDTH,
        maximumSpacing: 2400,
        pierHeight: 0,
        pierWidth: PIER_WIDTH,
      },
    })

  const rimAtTop = (mesh: THREE.Mesh, center: Point, top: number): PlanVertex[] =>
    planVerticesOf(mesh).filter(
      (vertex) =>
        Math.abs(vertex.height - top) < 1 &&
        Math.abs(distanceBetween(vertex, center) - COLUMN_WIDTH / 2) < 1,
    )

  it('builds each column as a cylinder of radius 75 between its bottom and its top', () => {
    const node = roundNode()
    const meshes = columnMeshesOf(build(node), node)

    expect(meshes).toHaveLength(SAMPLE_COLUMN_COUNT)
    for (const column of node.columns) {
      const mesh = nearestMesh(meshes, column.position)
      const [lowest, highest] = heightRangeOf(mesh)
      expect(lowest).toBeCloseTo(column.bottom, PRECISION)
      expect(highest).toBeCloseTo(column.top, PRECISION)
      for (const vertex of planVerticesOf(mesh)) {
        expect(distanceBetween(vertex, column.position)).toBeLessThan(COLUMN_WIDTH / 2 + 1e-3)
      }
    }
  })

  it('gives each cylinder 24 sides', () => {
    const node = roundNode()
    const [column] = node.columns
    const mesh = nearestMesh(columnMeshesOf(build(node), node), column!.position)

    const rim = rimAtTop(mesh, column!.position, column!.top)
    const corners = new Set(
      rim.map(({ x, y }) => `${Math.round(x * 100) / 100 + 0},${Math.round(y * 100) / 100 + 0}`),
    )

    for (const vertex of rim) {
      expect(distanceBetween(vertex, column!.position)).toBeCloseTo(COLUMN_WIDTH / 2, PRECISION)
    }
    expect(corners.size).toBe(ROUND_SIDES)
  })
})

describe('buildPorchSupports piers', () => {
  it('builds one pier mesh for each pier of the porch', () => {
    const node = samplePorchNode()

    expect(node.piers).toHaveLength(SAMPLE_COLUMN_COUNT)
    expect(pierMeshesOf(build(node), node)).toHaveLength(SAMPLE_COLUMN_COUNT)
  })

  it('builds each pier as a box 300 mm square from the grade to the deck bottom, turned to the axis', () => {
    const node = samplePorchNode()
    const meshes = pierMeshesOf(build(node), node)

    for (const pier of node.piers) {
      expect([pier.bottom, pier.top]).toEqual([GRADE, DECK_BOTTOM])
      expectBoxAt(
        nearestMesh(meshes, pier.position),
        boxCorners({ center: pier.position, width: PIER_WIDTH, axis: node.axis }, [
          GRADE,
          DECK_BOTTOM,
        ]),
      )
    }
  })

  it('turns the sides of each pier to the axis of the porch', () => {
    const node = samplePorchNode()
    node.axis = TURNED_AXIS
    const meshes = pierMeshesOf(build(node), node)

    for (const pier of node.piers) {
      expectBoxAt(
        nearestMesh(meshes, pier.position),
        boxCorners({ center: pier.position, width: PIER_WIDTH, axis: TURNED_AXIS }, [
          pier.bottom,
          pier.top,
        ]),
      )
    }
  })

  it('raises each pier 750 above the deck and starts the column on its top', () => {
    const node = samplePorchNode({
      supports: {
        shape: 'square',
        columnWidth: COLUMN_WIDTH,
        maximumSpacing: 2400,
        pierHeight: RAISED_PIER_HEIGHT,
        pierWidth: PIER_WIDTH,
      },
    })
    const group = build(node)

    for (const pier of node.piers) {
      const mesh = nearestMesh(pierMeshesOf(group, node), pier.position)
      expect(heightRangeOf(mesh)[0]).toBeCloseTo(GRADE, PRECISION)
      expect(heightRangeOf(mesh)[1]).toBeCloseTo(RAISED_PIER_TOP, PRECISION)
    }
    for (const column of node.columns) {
      const mesh = nearestMesh(columnMeshesOf(group, node), column.position)
      expect(heightRangeOf(mesh)[0]).toBeCloseTo(RAISED_PIER_TOP, PRECISION)
    }
  })

  it('draws each pier with the masonry role of the piers surface and carries that surface', () => {
    const node = samplePorchNode()

    for (const mesh of pierMeshesOf(build(node), node)) {
      expect((mesh.material as THREE.Material).name).toBe(
        materialNameOf('masonry', node.surfaces.piers),
      )
      expect(mesh.userData.surface).toEqual(node.surfaces.piers)
    }
  })

  it('builds no pier whose top is not above its bottom', () => {
    const node = samplePorchNode()
    node.piers[0]!.top = node.piers[0]!.bottom
    node.piers[1]!.top = node.piers[1]!.bottom - 1

    expect(pierMeshesOf(build(node), node)).toHaveLength(SAMPLE_COLUMN_COUNT - 2)
  })
})
