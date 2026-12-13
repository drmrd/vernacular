import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import type { PorchSceneNode } from '../../core'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import {
  type PlanVertex,
  PORCH_PRECISION,
  expectMeshOnCorners,
  expectWallFaceUvs,
  heightRangeOf,
  positionOfVertex,
  samplePorchNode,
  triangleCenters,
  triangleIndicesOf,
  triangleNormals,
  uvOfVertex,
} from './porch-node-test-support'
import { PORCH_PART_ROLES } from './porch-part-roles'
import { buildPorchSteps } from './porch-steps-builder'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { planSurfaceUvs } from './surface-uvs'
import { meshesOf } from './wall-test-support'

type Flight = PorchSceneNode['flights'][number]

const DECK_TOP = -450
const GRADE = -1200
const SAMPLE_TREAD_COUNT = 3
const UV_FLOOR_ELEVATION = 3000
const FLAT_TOLERANCE = 0.01

const STEPS_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: UV_FLOOR_ELEVATION,
}

/** A provider that lays a tile on the role of the steps and on no other role. */
const tiledProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) =>
    role === PORCH_PART_ROLES.steps ? STEPS_TILE : undefined,
  )

const build = (node: PorchSceneNode): THREE.Group => buildPorchSteps(node, new RecordingProvider())

const onlyFlightOf = (node: PorchSceneNode): Flight => {
  expect(node.flights).toHaveLength(1)
  return node.flights[0]!
}

const onlyMeshOf = (group: THREE.Group): THREE.Mesh => {
  const meshes = meshesOf(group)
  expect(meshes).toHaveLength(1)
  return meshes[0]!
}

/** The bottom and the top of each tread prism, on the corners of the tread. */
const prismCorners = (flight: Flight): PlanVertex[] =>
  flight.treads.flatMap((tread) =>
    [flight.bottom, tread.top].flatMap((height) =>
      tread.corners.map(({ x, y }) => ({ x, y, height })),
    ),
  )

/** The distinct heights of the triangles that face up, highest first. */
const upwardHeightsOf = (mesh: THREE.Mesh): number[] => {
  const normals = triangleNormals(mesh)
  const heights = triangleCenters(mesh)
    .filter((_, triangle) => normals[triangle]!.y > 1 - FLAT_TOLERANCE)
    .map(({ y }) => Math.round(y))
  return [...new Set(heights)].sort((a, b) => b - a)
}

describe('buildPorchSteps', () => {
  it('builds one mesh for the whole flight', () => {
    const node = samplePorchNode()

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(onlyFlightOf(node).treads).toHaveLength(SAMPLE_TREAD_COUNT)
    expect(meshesOf(group)).toHaveLength(1)
  })

  it('holds a prism on the corners of each tread, from the bottom of the flight to its top', () => {
    const node = samplePorchNode()
    const flight = onlyFlightOf(node)

    expect(flight.bottom).toBe(GRADE)
    expectMeshOnCorners(onlyMeshOf(build(node)), prismCorners(flight))
  })

  it('faces up at the top of each tread', () => {
    const node = samplePorchNode()
    const flight = onlyFlightOf(node)

    const heights = upwardHeightsOf(onlyMeshOf(build(node)))

    expect(heights).toEqual(flight.treads.map(({ top }) => Math.round(top)).sort((a, b) => b - a))
  })

  it('reaches one riser below the deck top at its highest vertex', () => {
    const node = samplePorchNode()
    const flight = onlyFlightOf(node)

    const [lowest, highest] = heightRangeOf(onlyMeshOf(build(node)))

    expect(lowest).toBeCloseTo(GRADE, PORCH_PRECISION)
    expect(highest).toBeCloseTo(DECK_TOP - flight.riserHeight, PORCH_PRECISION)
    expect(highest).toBeCloseTo(Math.max(...flight.treads.map(({ top }) => top)), PORCH_PRECISION)
  })

  it('draws the flight with the role of the steps and the steps surface and carries that surface', () => {
    const node = samplePorchNode()

    const mesh = onlyMeshOf(build(node))

    expect((mesh.material as THREE.Material).name).toBe(
      materialNameOf(PORCH_PART_ROLES.steps, node.surfaces.steps),
    )
    expect(mesh.userData.surface).toEqual(node.surfaces.steps)
  })

  it('writes the texture coordinates of the tread tops as those of a floor facing up', () => {
    const mesh = onlyMeshOf(buildPorchSteps(samplePorchNode(), tiledProvider()))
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
    const mesh = onlyMeshOf(buildPorchSteps(samplePorchNode(), tiledProvider()))
    expect(expectWallFaceUvs(mesh, STEPS_TILE, PORCH_PRECISION)).toBeGreaterThan(0)
  })

  it('builds no mesh for a flight with no tread', () => {
    const node = samplePorchNode()
    onlyFlightOf(node).treads = []

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(meshesOf(group)).toHaveLength(0)
  })

  it('builds an empty group for a porch with no flight', () => {
    const node = samplePorchNode()
    node.flights = []

    const group = build(node)

    expect(group).toBeInstanceOf(THREE.Group)
    expect(group.children).toHaveLength(0)
  })
})
