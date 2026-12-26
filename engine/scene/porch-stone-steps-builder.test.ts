import type * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  flightBlocks,
  pointInPolygon,
  porchFlightSurface,
  type Point,
  type PorchSceneNode,
} from '../../core'
import { sampleFlight } from '../../core/porch/porch-samples-test-support'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import {
  type PlanTriangle,
  type PlanVertex,
  PORCH_PRECISION,
  expectMeshOnCorners,
  expectWallFaceUvs,
  planTrianglesOf,
  positionOfVertex,
  samplePorchNode,
  triangleIndicesOf,
  triangleNormals,
  uvOfVertex,
} from './porch-node-test-support'
import { buildPorchSteps } from './porch-steps-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { planSurfaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

type Flight = PorchSceneNode['flights'][number]

const FLAT_TOLERANCE = 0.01

/** Heights of the three treads of the sample flight, and of the undersides of their 75 mm slabs. */
const TREAD_TOPS = [-637.5, -825, -1012.5]
const SLAB_BOTTOMS = [-712.5, -900, -1087.5]
/** How far out from the deck edge the face of each riser and the front of the slab over it stand. */
const RISER_FACES = [250, 530, 810]
const SLAB_FRONTS = [280, 560, 840]
/** Each slab starts at the riser face under the slab above it; the first starts at the deck edge. */
const SLAB_BACKS = [0, 250, 530]
/** Plan x of points across the 1200 mm flight, off its sides. */
const ACROSS_THE_FLIGHT = [2410, 3000, 3590]

const STEPS_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: 3000,
}

/** A provider that lays a tile on the role of stone and on no other role. */
const tiledProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) => (role === 'stone' ? STEPS_TILE : undefined))

const stonePorchNode = (): PorchSceneNode =>
  samplePorchNode({
    steps: [{ ...sampleFlight('front-steps', 'south', 3000), material: 'stone' }],
  })

const onlyFlightOf = (node: PorchSceneNode): Flight => {
  expect(node.flights).toHaveLength(1)
  return node.flights[0]!
}

const meshBuiltFrom = (
  node: PorchSceneNode,
  provider: RecordingProvider = new RecordingProvider(),
): THREE.Mesh => {
  const meshes = meshesOf(buildPorchSteps(node, provider))
  expect(meshes).toHaveLength(1)
  return meshes[0]!
}

const blockCorners = (flight: Flight): PlanVertex[] =>
  flightBlocks(flight).flatMap(({ footprint, bottom, top }) =>
    [bottom, top].flatMap((height) => footprint.map(({ x, y }) => ({ x, y, height }))),
  )

/** The triangles of a mesh that lie flat at one height and face up (1) or down (-1). */
const flatTrianglesAt = (mesh: THREE.Mesh, height: number, facing: 1 | -1): PlanTriangle[] =>
  planTrianglesOf(mesh).filter(
    ({ corners, normal }) =>
      normal.y * facing > 1 - FLAT_TOLERANCE &&
      corners.every((corner) => Math.abs(corner.height - height) < FLAT_TOLERANCE),
  )

const isUnder = (point: Point, triangles: PlanTriangle[]): boolean =>
  triangles.some(({ corners }) => pointInPolygon(point, corners))

/** The distances out from the south deck edge that these triangles start and end at. */
const reachOutOf = (triangles: PlanTriangle[]): number[] => {
  const distances = triangles.flatMap(({ corners }) => corners.map(({ y }) => 0 - y))
  return [Math.min(...distances), Math.max(...distances)]
}

describe('buildPorchSteps for a stone flight', () => {
  it('builds one mesh on the corners of the slab and the base of each tread, and no other', () => {
    const node = stonePorchNode()
    const flight = onlyFlightOf(node)

    expect(flightBlocks(flight)).toHaveLength(6)
    expectMeshOnCorners(meshBuiltFrom(node), blockCorners(flight))
  })

  it('shows the underside of each slab where it reaches past the face of its base', () => {
    const mesh = meshBuiltFrom(stonePorchNode())

    SLAB_BOTTOMS.forEach((height, tread) => {
      const underside = flatTrianglesAt(mesh, height, -1)
      const underTheNosing = (RISER_FACES[tread]! + SLAB_FRONTS[tread]!) / 2
      for (const x of ACROSS_THE_FLIGHT) {
        expect(isUnder({ x, y: -underTheNosing }, underside)).toBe(true)
      }
    })
  })

  it('faces up at each tread top, from under the nosing above to the front of the tread', () => {
    const mesh = meshBuiltFrom(stonePorchNode())

    TREAD_TOPS.forEach((height, tread) => {
      const [back, front] = reachOutOf(flatTrianglesAt(mesh, height, 1))

      expect(back).toBeCloseTo(SLAB_BACKS[tread]!, PORCH_PRECISION)
      expect(front).toBeCloseTo(SLAB_FRONTS[tread]!, PORCH_PRECISION)
    })
  })

  it('draws the flight in the role of stone on its own surface and carries that surface', () => {
    const node = stonePorchNode()
    const surface = porchFlightSurface(node.element.id, 'front-steps')

    const mesh = meshBuiltFrom(node)

    expect((mesh.material as THREE.Material).name).toBe(materialNameOf('stone', surface))
    expect(mesh.userData.surface).toEqual(surface)
  })

  it('writes the texture coordinates of the tops as those of a floor facing up', () => {
    const mesh = meshBuiltFrom(stonePorchNode(), tiledProvider())
    const normals = triangleNormals(mesh)
    let checked = 0

    triangleIndicesOf(mesh).forEach((corners, triangle) => {
      if (normals[triangle]!.y < 1 - FLAT_TOLERANCE) return
      for (const vertex of corners) {
        const { x, y, z } = positionOfVertex(mesh, vertex)
        const [u, v] = planSurfaceUvs([x, y, z], 'up', STEPS_TILE)
        const [actualU, actualV] = uvOfVertex(mesh, vertex)
        expect(actualU).toBeCloseTo(u!, PORCH_PRECISION)
        expect(actualV).toBeCloseTo(v!, PORCH_PRECISION)
        checked += 1
      }
    })
    expect(checked).toBeGreaterThan(0)
  })

  it('writes the texture coordinates of the upright faces as those of a wall face', () => {
    const mesh = meshBuiltFrom(stonePorchNode(), tiledProvider())

    expect(expectWallFaceUvs(mesh, STEPS_TILE, PORCH_PRECISION)).toBeGreaterThan(0)
  })

  it('leaves a wood flight on the corners of its three tread blocks', () => {
    const node = samplePorchNode()
    const flight = onlyFlightOf(node)

    expect(flightBlocks(flight)).toHaveLength(3)
    expectMeshOnCorners(meshBuiltFrom(node), blockCorners(flight))
  })

  it('builds no mesh for a stone flight with no tread', () => {
    const node = stonePorchNode()
    onlyFlightOf(node).treads = []

    const group = buildPorchSteps(node, new RecordingProvider())

    expect(meshesOf(group)).toHaveLength(0)
  })
})
