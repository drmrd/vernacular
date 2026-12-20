import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  chimneySelectionId,
  elementKey,
  type ChimneySceneNode,
  type Point,
  type SurfaceFrame,
  type SurfaceRef,
} from '../../core'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'

import { buildChimneySegment } from './chimney-builder'
import {
  planCornersByHeight,
  sampleChimneyNode,
  SAMPLE_BOTTOM,
  SAMPLE_CORNERS,
  SAMPLE_TOP,
  triangleArea,
  triangleCenter,
  triangleNormal,
  trianglesOf,
  type DrawnVertex,
} from './chimney-node-test-support'
import { meshesOf } from './opening-motion-test-support'
import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { expectCloseTo } from './roof-node-test-support'
import { frameSurfaceUvs, planSurfaceUvs } from './surface-uvs'

const CAP_HEIGHT = 75
const CAP_OVERHANG = 40
const SAMPLE_WIDTH = 600
const SAMPLE_DEPTH = 900
const FLOOR_ELEVATION = 3000
const ON_THE_LINE_MM = 0.001
const MASONRY_PLACEMENT: SurfaceImagePlacement = {
  tileSize: { width: 450, height: 150 },
  rotationDeg: 0,
  floorElevation: FLOOR_ELEVATION,
}

const masonryProvider = (): RecordingProvider =>
  new RecordingProvider((role: SurfaceRole) => (role === 'masonry' ? MASONRY_PLACEMENT : undefined))

const withCap = (): ChimneySceneNode =>
  sampleChimneyNode({ cap: { height: CAP_HEIGHT, overhang: CAP_OVERHANG } })

const keyOf = ({ x, y }: Point): string => `${x},${y}`

/** The frame of the side from corner `side` to the next: u grows around the stack from the first corner. */
const sideFrame = (corners: ChimneySceneNode['corners'], side: number): SurfaceFrame => {
  const perimeterBefore = corners
    .slice(0, side)
    .reduce((sum, _corner, at) => sum + Math.hypot(...towardNext(corners, at)), 0)
  const [dx, dy] = towardNext(corners, side)
  const length = Math.hypot(dx, dy)
  const along = { x: dx / length, y: dy / length }
  const start = corners[side]!
  return {
    origin: {
      x: start.x - along.x * perimeterBefore,
      y: start.y - along.y * perimeterBefore,
      height: -FLOOR_ELEVATION,
    },
    uAxis: { x: along.x, y: along.y, height: 0 },
    vAxis: { x: 0, y: 0, height: 1 },
  }
}

const towardNext = (corners: ChimneySceneNode['corners'], at: number): [number, number] => {
  const from = corners[at]!
  const to = corners[(at + 1) % corners.length]!
  return [to.x - from.x, to.y - from.y]
}

const distanceFromSideLine = (
  corners: ChimneySceneNode['corners'],
  side: number,
  vertex: DrawnVertex,
): number => {
  const [dx, dy] = towardNext(corners, side)
  const start = corners[side]!
  const [x, , z] = vertex.position
  return Math.abs((x - start.x) * dy - (0 - z - start.y) * dx) / Math.hypot(dx, dy)
}

const isLevel = (triangle: DrawnVertex[]): boolean =>
  triangle.every((vertex) => vertex.position[1] === triangle[0]!.position[1])

const positionsOf = (vertices: DrawnVertex[]): number[] =>
  vertices.flatMap((vertex) => vertex.position)

const uvsOf = (vertices: DrawnVertex[]): number[] => vertices.flatMap((vertex) => vertex.uv)

const meshTriangles = (group: THREE.Group): DrawnVertex[][] => meshesOf(group).flatMap(trianglesOf)

const planCentroid = (corners: ChimneySceneNode['corners']): Point => ({
  x: corners.reduce((sum, corner) => sum + corner.x, 0) / corners.length,
  y: corners.reduce((sum, corner) => sum + corner.y, 0) / corners.length,
})

/** How far the face points away from the point in plan, along the horizontal part of its normal; plan y runs along negative world z. */
const outwardness = (triangle: DrawnVertex[], from: Point): number => {
  const [nx, , nz] = triangleNormal(triangle)
  const [cx, , cz] = triangleCenter(triangle)
  return nx * (cx - from.x) + nz * (cz + from.y)
}

const levelTrianglesAt = (group: THREE.Group, height: number): DrawnVertex[][] =>
  meshTriangles(group).filter(
    (triangle) => isLevel(triangle) && triangle[0]!.position[1] === height,
  )

const totalArea = (triangles: DrawnVertex[][]): number =>
  triangles.reduce((sum, triangle) => sum + triangleArea(triangle), 0)

describe('buildChimneySegment', () => {
  it('builds a segment with no cap as a prism on its four corners from bottom to top', () => {
    const node = sampleChimneyNode({ bottom: 100, top: 2900 })

    const group = buildChimneySegment(node, new RecordingProvider())

    expect(group).toBeInstanceOf(THREE.Group)
    const plan = SAMPLE_CORNERS.map(keyOf).sort()
    expect(planCornersByHeight(meshesOf(group))).toEqual([
      [100, plan],
      [2900, plan],
    ])
  })

  it('runs the shaft to the top less the cap height and widens the cap by its overhang on each side', () => {
    const group = buildChimneySegment(withCap(), new RecordingProvider())

    const shaft = SAMPLE_CORNERS.map(keyOf)
    const cap = ['960,1960', '1640,1960', '1640,2940', '960,2940']
    expect(planCornersByHeight(meshesOf(group))).toEqual([
      [0, shaft.sort()],
      [SAMPLE_TOP - CAP_HEIGHT, [...shaft, ...cap].sort()],
      [SAMPLE_TOP, cap.sort()],
    ])
  })

  it('builds no mesh for a segment whose top equals its bottom', () => {
    const node = sampleChimneyNode({ bottom: 500, top: 500 })

    const group = buildChimneySegment(node, new RecordingProvider())

    expect(meshesOf(group)).toHaveLength(0)
    expect(group.children).toHaveLength(0)
  })

  it('draws every mesh with the masonry material of the stack and carries its surface', () => {
    const node = withCap()
    const provider = new RecordingProvider()

    const group = buildChimneySegment(node, provider)

    const meshes = meshesOf(group)
    expect(meshes.length).toBeGreaterThan(0)
    for (const mesh of meshes) {
      expect(mesh.material).toBe(provider.material('masonry', node.surface))
      expect((mesh.material as THREE.Material).name).toBe(materialNameOf('masonry', node.surface))
      expect(mesh.userData.surface as SurfaceRef).toEqual(node.surface)
    }
  })

  it('marks the group with the selection id of the whole stack', () => {
    const node = sampleChimneyNode()

    const group = buildChimneySegment(node, new RecordingProvider())

    expect(group.userData.entityId).toBe(chimneySelectionId(node.chimneyId))
    expect(group.userData.entityId).toBe(elementKey(node.element))
  })

  it('writes the texture coordinates of each side around the stack from the first corner, by world height', () => {
    const node = sampleChimneyNode()

    const group = buildChimneySegment(node, masonryProvider())

    const sides = meshTriangles(group).filter((triangle) => !isLevel(triangle))
    expect(sides.length).toBeGreaterThan(0)
    for (const triangle of sides) {
      const side = [0, 1, 2, 3].find((candidate) =>
        triangle.every(
          (vertex) => distanceFromSideLine(node.corners, candidate, vertex) < ON_THE_LINE_MM,
        ),
      )
      expect(side).toBeDefined()
      expectCloseTo(
        uvsOf(triangle),
        frameSurfaceUvs(positionsOf(triangle), sideFrame(node.corners, side!), MASONRY_PLACEMENT),
      )
    }
  })

  it('writes the texture coordinates of the top face as those of a floor', () => {
    const group = buildChimneySegment(sampleChimneyNode(), masonryProvider())

    const tops = meshTriangles(group).filter(
      (triangle) => isLevel(triangle) && triangle[0]!.position[1] === SAMPLE_TOP,
    )
    expect(tops.length).toBeGreaterThan(0)
    for (const triangle of tops) {
      expectCloseTo(uvsOf(triangle), planSurfaceUvs(positionsOf(triangle), 'up', MASONRY_PLACEMENT))
    }
  })

  it('closes the cap, not the shaft, with a level top face on the widened corners', () => {
    const group = buildChimneySegment(withCap(), masonryProvider())

    const top = levelTrianglesAt(group, SAMPLE_TOP)
    const corners = new Set(
      top.flatMap((triangle) => triangle.map(({ position: [x, , z] }) => `${x},${0 - z}`)),
    )
    expect([...corners].sort()).toEqual(['1640,1960', '1640,2940', '960,1960', '960,2940'])
    expect(totalArea(top)).toBeCloseTo(
      (SAMPLE_WIDTH + 2 * CAP_OVERHANG) * (SAMPLE_DEPTH + 2 * CAP_OVERHANG),
      3,
    )
  })

  it('faces every side outward from the stack and the top face up', () => {
    const group = buildChimneySegment(withCap(), masonryProvider())

    const centroid = planCentroid(SAMPLE_CORNERS)
    const triangles = meshTriangles(group)
    const sides = triangles.filter((triangle) => !isLevel(triangle))
    expect(sides.length).toBeGreaterThan(0)
    for (const side of sides) expect(outwardness(side, centroid)).toBeGreaterThan(0)
    const top = levelTrianglesAt(group, SAMPLE_TOP)
    expect(top.length).toBeGreaterThan(0)
    for (const face of top) expect(triangleNormal(face)[1]).toBeGreaterThan(0)
  })

  it('gives the cap an underside facing down that covers the overhang around the shaft', () => {
    const group = buildChimneySegment(withCap(), masonryProvider())

    const underside = levelTrianglesAt(group, SAMPLE_TOP - CAP_HEIGHT).filter(
      (triangle) => triangleNormal(triangle)[1] < 0,
    )
    expect(underside.length).toBeGreaterThan(0)
    const widened = (SAMPLE_WIDTH + 2 * CAP_OVERHANG) * (SAMPLE_DEPTH + 2 * CAP_OVERHANG)
    expect(totalArea(underside)).toBeCloseTo(widened - SAMPLE_WIDTH * SAMPLE_DEPTH, 3)
  })

  it('builds no zero-height shaft under a cap as tall as the whole segment', () => {
    const node = sampleChimneyNode({
      bottom: 0,
      top: SAMPLE_TOP,
      cap: { height: SAMPLE_TOP, overhang: CAP_OVERHANG },
    })

    const group = buildChimneySegment(node, masonryProvider())

    const triangles = meshTriangles(group)
    expect(triangles.length).toBeGreaterThan(0)
    for (const triangle of triangles) expect(triangleArea(triangle)).toBeGreaterThan(0)
    for (const triangle of triangles.filter(isLevel)) {
      // The bottom face lies a hair above the base, by the inset of ADR-0150.
      expect([SAMPLE_BOTTOM, SAMPLE_TOP]).toContain(Math.round(triangle[0]!.position[1]))
    }
  })
})

describe('buildChimneySegment cap underside', () => {
  it('writes the texture coordinates of the cap underside as those of a ceiling', () => {
    const group = buildChimneySegment(withCap(), masonryProvider())

    const underside = levelTrianglesAt(group, SAMPLE_TOP - CAP_HEIGHT).filter(
      (triangle) => triangleNormal(triangle)[1] < 0,
    )
    expect(underside.length).toBeGreaterThan(0)
    for (const triangle of underside) {
      expectCloseTo(
        uvsOf(triangle),
        planSurfaceUvs(positionsOf(triangle), 'down', MASONRY_PLACEMENT),
      )
    }
  })
})
