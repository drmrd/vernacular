import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { porchFlightSurface, type PorchSceneNode } from '../../core'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import {
  type PlanVertex,
  PORCH_PRECISION,
  expectMeshOnCorners,
  expectWallFaceUvs,
  heightRangeOf,
  planFacing,
  porchNodeOf,
  positionOfVertex,
  samplePorchNode,
  triangleCenters,
  triangleIndicesOf,
  triangleNormals,
  uvOfVertex,
} from './porch-node-test-support'
import { PORCH_MATERIAL_ROLES } from './porch-material-roles'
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
const UPPER_FLOOR_ELEVATION = 3000
/** Puts the grade so near under the deck that the top step stands above the underside of the deck. */
const SHALLOW_GRADE = -730
/** The sample flight starts at the south edge of the porch, which runs along plan y = 0. */
const SOUTH_EDGE_Y = 0

const STEPS_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: UV_FLOOR_ELEVATION,
}

/** A provider that lays a tile on the role of wood and on no other role. */
const tiledProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) =>
    role === PORCH_MATERIAL_ROLES.wood ? STEPS_TILE : undefined,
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

  it('draws a wood flight in the role of wood on its own surface and carries that surface', () => {
    const node = samplePorchNode()
    const surface = porchFlightSurface(node.element.id, 'front-steps')

    const mesh = onlyMeshOf(build(node))

    expect((mesh.material as THREE.Material).name).toBe(
      materialNameOf(PORCH_MATERIAL_ROLES.wood, surface),
    )
    expect(mesh.userData.surface).toEqual(surface)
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

describe('buildPorchSteps on a porch over another story', () => {
  const topTreadOf = (flight: Flight): Flight['treads'][number] =>
    flight.treads.reduce((highest, tread) => (tread.top > highest.top ? tread : highest))

  /** The area of the triangles that reach above `height`, summed by the plan y they face. */
  const areaByFacingAbove = (mesh: THREE.Mesh, height: number) => {
    const normals = triangleNormals(mesh)
    const areas = { towardClimber: 0, towardPorch: 0 }
    triangleIndicesOf(mesh).forEach((corners, triangle) => {
      const points = corners.map((vertex) => positionOfVertex(mesh, vertex))
      if (points.every(({ y }) => y <= height + FLAT_TOLERANCE)) return
      const facing = planFacing(normals[triangle]!)
      expect(facing.x).toBeCloseTo(0, PORCH_PRECISION)
      expect(Math.abs(facing.y)).toBeCloseTo(1, PORCH_PRECISION)
      const side = facing.y < 0 ? 'towardClimber' : 'towardPorch'
      areas[side] += new THREE.Triangle(...points).getArea()
    })
    return areas
  }

  it('closes the gap between the top step and the deck for a view from either side of it', () => {
    const node = porchNodeOf(samplePorch(), UPPER_FLOOR_ELEVATION, { overStory: true })
    const flight = onlyFlightOf(node)
    const { top, corners } = topTreadOf(flight)
    const { deckBottom } = node.levels
    const innerCorners = corners.filter(({ y }) => Math.abs(y - SOUTH_EDGE_Y) < FLAT_TOLERANCE)
    expect(node.aprons).toEqual([])
    expect(top).toBeLessThan(deckBottom)
    expect(innerCorners).toHaveLength(2)

    const mesh = onlyMeshOf(buildPorchSteps(node, tiledProvider()))

    expectMeshOnCorners(mesh, [
      ...prismCorners(flight),
      ...innerCorners.map(({ x, y }) => ({ x, y, height: deckBottom })),
    ])
    const width = Math.abs(innerCorners[1]!.x - innerCorners[0]!.x)
    const gapArea = width * (deckBottom - top)
    expect(areaByFacingAbove(mesh, top)).toEqual({
      towardClimber: expect.closeTo(gapArea, 0),
      towardPorch: expect.closeTo(gapArea, 0),
    })
    expect(expectWallFaceUvs(mesh, STEPS_TILE, PORCH_PRECISION)).toBeGreaterThan(0)
  })

  it('adds nothing to a flight whose top step already stands above the underside of the deck', () => {
    const site = { overStory: true, gradeElevation: SHALLOW_GRADE }
    const node = porchNodeOf(samplePorch(), 0, site)
    const flight = onlyFlightOf(node)
    expect(topTreadOf(flight).top).toBeGreaterThan(node.levels.deckBottom)

    expectMeshOnCorners(onlyMeshOf(build(node)), prismCorners(flight))
  })
})
