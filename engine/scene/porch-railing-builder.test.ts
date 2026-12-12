import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { Point, PorchSceneNode } from '../../core'
import { BALUSTER_WIDTH_MM } from '../../core/porch/porch-dimensions'

import { samplePorchNode } from './porch-node-test-support'
import { buildPorchRailing } from './porch-railing-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { meshesOf } from './wall-test-support'

type Run = PorchSceneNode['railings'][number]

const SAMPLE_RUN_COUNT = 4
const RAIL_SECTION = 50
const BOTTOM_RAIL_CLEARANCE = 75
const TRIANGLES_PER_BOX = 12
const RAIL_COUNT = 2
/** Positions are single-precision floats, which hold about 0.001 mm at 6 m. */
const PRECISION = 2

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

const triangleCountOf = (mesh: THREE.Mesh): number => {
  const index = mesh.geometry.getIndex()
  const corners = index === null ? mesh.geometry.getAttribute('position').count : index.count
  return corners / 3
}

const middleOf = ({ from, to }: Run): Point => ({ x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 })

const distanceBetween = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y)

/** The mesh whose plan bounds are centered nearest the middle of a run. */
const meshOfRun = (group: THREE.Group, run: Run): THREE.Mesh => {
  const centerOf = (mesh: THREE.Mesh): Point => {
    const vertices = planVerticesOf(mesh)
    const between = (values: number[]): number => (Math.min(...values) + Math.max(...values)) / 2
    return { x: between(vertices.map(({ x }) => x)), y: between(vertices.map(({ y }) => y)) }
  }
  const nearest = [...meshesOf(group)].sort(
    (a, b) =>
      distanceBetween(centerOf(a), middleOf(run)) - distanceBetween(centerOf(b), middleOf(run)),
  )[0]
  if (nearest === undefined) throw new Error('no railing mesh')
  return nearest
}

interface BoxFootprint {
  center: Point
  along: number
  across: number
  direction: Point
}

/** The eight corners of a box laid along `direction`, between two heights. */
const boxCorners = (
  { center, along, across, direction }: BoxFootprint,
  [bottom, top]: [number, number],
): PlanVertex[] =>
  [bottom, top].flatMap((height) =>
    [-along / 2, along / 2].flatMap((lengthwise) =>
      [-across / 2, across / 2].map((crosswise) => ({
        x: center.x + direction.x * lengthwise - direction.y * crosswise,
        y: center.y + direction.y * lengthwise + direction.x * crosswise,
        height,
      })),
    ),
  )

const directionOf = ({ from, to }: Run): Point => {
  const length = distanceBetween(from, to)
  return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
}

/** The corners of the top rail, the bottom rail, and each baluster of a run. */
const runCorners = (run: Run): PlanVertex[] => {
  const direction = directionOf(run)
  const length = distanceBetween(run.from, run.to)
  const topRail: [number, number] = [run.top - RAIL_SECTION, run.top]
  const bottomRail: [number, number] = [
    run.deckTop + BOTTOM_RAIL_CLEARANCE,
    run.deckTop + BOTTOM_RAIL_CLEARANCE + RAIL_SECTION,
  ]
  const rail = (heights: [number, number]): PlanVertex[] =>
    boxCorners({ center: middleOf(run), along: length, across: RAIL_SECTION, direction }, heights)
  const baluster = (center: Point): PlanVertex[] =>
    boxCorners({ center, along: BALUSTER_WIDTH_MM, across: BALUSTER_WIDTH_MM, direction }, [
      bottomRail[1],
      topRail[0],
    ])
  return [...rail(topRail), ...rail(bottomRail), ...run.balusters.flatMap(baluster)]
}

const distanceBetweenVertices = (a: PlanVertex, b: PlanVertex): number =>
  Math.hypot(a.x - b.x, a.y - b.y, a.height - b.height)

const nearestDistance = (vertex: PlanVertex, among: PlanVertex[]): number =>
  Math.min(...among.map((other) => distanceBetweenVertices(vertex, other)))

/** Every vertex sits on a corner and every corner has a vertex: the mesh is those boxes. */
const expectBoxesAt = (mesh: THREE.Mesh, corners: PlanVertex[]): void => {
  const vertices = planVerticesOf(mesh)
  for (const vertex of vertices) {
    expect(nearestDistance(vertex, corners)).toBeCloseTo(0, PRECISION)
  }
  for (const corner of corners) {
    expect(nearestDistance(corner, vertices)).toBeCloseTo(0, PRECISION)
  }
}

const build = (node: PorchSceneNode): THREE.Group =>
  buildPorchRailing(node, new RecordingProvider())

describe('buildPorchRailing', () => {
  it('builds one mesh for each railing run of the porch', () => {
    const node = samplePorchNode()

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(node.railings).toHaveLength(SAMPLE_RUN_COUNT)
    expect(meshesOf(group)).toHaveLength(SAMPLE_RUN_COUNT)
  })

  it('builds each run as a top rail, a bottom rail, and a square box for each baluster', () => {
    const node = samplePorchNode()
    const group = build(node)

    for (const run of node.railings) {
      expect(run.balusters.length).toBeGreaterThan(0)
      expectBoxesAt(meshOfRun(group, run), runCorners(run))
    }
  })

  it('spans each run from the underside of its bottom rail to its top', () => {
    const node = samplePorchNode()
    const group = build(node)

    for (const run of node.railings) {
      const [lowest, highest] = heightRangeOf(meshOfRun(group, run))
      expect(lowest).toBeCloseTo(run.deckTop + BOTTOM_RAIL_CLEARANCE, PRECISION)
      expect(highest).toBeCloseTo(run.top, PRECISION)
    }
  })

  it('gives each run 12 triangles for each box it holds', () => {
    const node = samplePorchNode()
    const group = build(node)

    for (const run of node.railings) {
      expect(triangleCountOf(meshOfRun(group, run))).toBe(
        TRIANGLES_PER_BOX * (RAIL_COUNT + run.balusters.length),
      )
    }
  })

  it('draws each run with the trim role of the railing surface and carries that surface', () => {
    const node = samplePorchNode()
    const meshes = meshesOf(build(node))

    expect(meshes).toHaveLength(SAMPLE_RUN_COUNT)
    for (const mesh of meshes) {
      expect((mesh.material as THREE.Material).name).toBe(
        materialNameOf('trim', node.surfaces.railing),
      )
      expect(mesh.userData.surface).toEqual(node.surfaces.railing)
    }
  })

  it('builds the two rails of a run that has no baluster', () => {
    const node = samplePorchNode()
    const [bare] = node.railings
    bare!.balusters = []

    const mesh = meshOfRun(build(node), bare!)

    expectBoxesAt(mesh, runCorners(bare!))
    expect(triangleCountOf(mesh)).toBe(TRIANGLES_PER_BOX * RAIL_COUNT)
  })

  it('builds an empty group for a porch with no railing', () => {
    const node = samplePorchNode()
    node.railings = []

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(group.children).toHaveLength(0)
  })
})
