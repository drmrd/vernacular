import { describe, expect, it } from 'vitest'
import * as THREE from 'three'

import {
  DEFAULT_BRICK_SIZE,
  DEFAULT_CHIMNEY_DEPTH_MM,
  DEFAULT_CHIMNEY_WIDTH_MM,
  builtinBrickSizes,
  builtinMasonryCladdings,
  drawnMotif,
  exteriorRegionRef,
  getEntry,
  inBrickSize,
  rasterPattern,
  surfaceKey,
  treatmentForPattern,
  wallFaceUv,
  type ChimneySceneNode,
  type PatternFinish,
  type Point,
} from '../../core'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'

import { buildChimneySegment } from './chimney-builder'
import {
  SAMPLE_CORNERS,
  sampleChimneyNode,
  triangleNormal,
  trianglesOf,
  type DrawnVertex,
} from './chimney-node-test-support'
import { meshesOf } from './opening-motion-test-support'

// BIA Technical Note 30 for the common bond: a header course in every seven.
// BIA Technical Note 10 (2009), Table 1, for the modular brick: 203.2 mm with its joint, courses of 67.7.
const MODULAR_TILE = { width: 203.2, height: 7 * 67.7 }
// F. E. Kidder (1898), section 230, for the common brick of 1889, and section 234 for its joint.
const COMMON_1889_TILE = { width: 209.6 + 6.4, height: 7 * 63.5 }

type Corners = ChimneySceneNode['corners']

const FLOOR_ELEVATION = 3000
const CAP = { height: 75, overhang: 40 }
const SHAFT_FOOT = 0
const CAP_BASE = 2925
const STACK_TOP = 3000
const ON_THE_CORNER_MM = 0.01
const UV_DIGITS = 4

const rectangle = (width: number, depth: number): Corners => [
  { x: 1000, y: 2000 },
  { x: 1000 + width, y: 2000 },
  { x: 1000 + width, y: 2000 + depth },
  { x: 1000, y: 2000 + depth },
]

const moved = (corners: Corners, dx: number, dy: number): Corners =>
  corners.map(({ x, y }) => ({ x: x + dx, y: y + dy })) as Corners

/** Turned about the middle of the stack. */
function turned(corners: Corners, degrees: number): Corners {
  const middle = {
    x: (corners[0].x + corners[2].x) / 2,
    y: (corners[0].y + corners[2].y) / 2,
  }
  const angle = (degrees * Math.PI) / 180
  return corners.map(({ x, y }) => ({
    x: middle.x + (x - middle.x) * Math.cos(angle) - (y - middle.y) * Math.sin(angle),
    y: middle.y + (x - middle.x) * Math.sin(angle) + (y - middle.y) * Math.cos(angle),
  })) as Corners
}

function commonBond(): PatternFinish {
  const entry = getEntry(builtinMasonryCladdings, 'brick-common-bond')
  const finish = entry === undefined ? undefined : treatmentForPattern(entry)
  if (finish?.kind !== 'pattern') throw new Error('common bond is not a pattern')
  return finish
}

function commonBondOf1889(): PatternFinish {
  const size = getEntry(builtinBrickSizes, 'us-common-1889')
  if (size === undefined) throw new Error('missing the brick of 1889')
  return inBrickSize(commonBond(), size)
}

function providerFor(node: ChimneySceneNode, finish: PatternFinish, floorElevation: number) {
  const paint = { [surfaceKey(node.surface)]: finish }
  return new PhysicalMaterialProvider({ paint, floorElevation })
}

function stackIn(finish: PatternFinish, overrides: Partial<ChimneySceneNode>): THREE.Group {
  const node = sampleChimneyNode(overrides)
  return buildChimneySegment(node, providerFor(node, finish, FLOOR_ELEVATION))
}

const isLevel = (triangle: DrawnVertex[]): boolean =>
  triangle.every((vertex) => vertex.position[1] === triangle[0]!.position[1])

const uprightTriangles = (group: THREE.Group): DrawnVertex[][] =>
  meshesOf(group)
    .flatMap(trianglesOf)
    .filter((triangle) => !isLevel(triangle))

const heightsOf = (vertices: DrawnVertex[]): number[] =>
  [...new Set(vertices.map((vertex) => Math.round(vertex.position[1])))].sort((a, b) => a - b)

/** Plan y runs along negative world z. */
const planOf = ({ position: [x, , z] }: DrawnVertex): Point => ({ x, y: 0 - z })

const distance = (from: Point, to: Point): number => Math.hypot(to.x - from.x, to.y - from.y)

const facingOf = (triangle: DrawnVertex[]): string => {
  const normal = triangleNormal(triangle)
  return normal.map((part) => Math.round((100 * part) / Math.hypot(...normal))).join()
}

/** Every upright face of the shaft and the cap counts its courses from the world datum. */
function expectLevelCourses(group: THREE.Group, tileHeight: number): void {
  const vertices = uprightTriangles(group).flat()
  expect(heightsOf(vertices)).toEqual([SHAFT_FOOT, CAP_BASE, STACK_TOP])
  for (const { position, uv } of vertices) {
    expect(uv[1]).toBeCloseTo(-(position[1] + FLOOR_ELEVATION) / tileHeight, UV_DIGITS)
  }
}

/**
 * At each corner after the first, the two sides that meet there both carry the length of the
 * outline up to that corner, on the shaft and on the cap.
 */
function expectSidesRunOn(group: THREE.Group, corners: Corners, width: number): void {
  expectRingRunsOn(group, corners, { level: SHAFT_FOOT, width })
  expectRingRunsOn(group, corners, { level: STACK_TOP, width })
}

/** `level` is the height of the shaft's foot or of the cap's top, `width` that of the tile. */
function expectRingRunsOn(
  group: THREE.Group,
  corners: Corners,
  { level, width }: { level: number; width: number },
): void {
  const atLevel = (vertex: DrawnVertex): boolean => Math.round(vertex.position[1]) === level
  const triangles = uprightTriangles(group).filter((triangle) => triangle.some(atLevel))
  const drawn = triangles.flat().filter(atLevel).map(planOf)
  const ring = corners.map(
    (corner) => [...drawn].sort((a, b) => distance(a, corner) - distance(b, corner))[0]!,
  )
  let lengthBefore = 0
  for (const at of [1, 2, 3]) {
    lengthBefore += distance(ring[at - 1]!, ring[at]!)
    const onCorner = (vertex: DrawnVertex): boolean =>
      distance(planOf(vertex), ring[at]!) < ON_THE_CORNER_MM
    const meeting = triangles.filter((triangle) => triangle.some(onCorner))
    expect(new Set(meeting.map(facingOf)).size).toBe(2)
    for (const vertex of meeting.flat().filter(onCorner)) {
      expect(vertex.uv[0]).toBeCloseTo(lengthBefore / width, UV_DIGITS)
    }
  }
}

describe('the courses of a chimney stack in common bond', () => {
  it('lie at the same world heights on all four faces of the shaft and the cap', () => {
    const group = stackIn(commonBond(), { cap: CAP })

    expectLevelCourses(group, MODULAR_TILE.height)
  })

  it('are in line with those of a wall in the same bond', () => {
    const node = sampleChimneyNode({ cap: CAP })
    const wall = exteriorRegionRef('w', 'left')
    const paint = {
      [surfaceKey(node.surface)]: commonBond(),
      [surfaceKey(wall)]: commonBond(),
    }
    const provider = new PhysicalMaterialProvider({ paint, floorElevation: FLOOR_ELEVATION })

    const group = buildChimneySegment(node, provider)

    const { tileSize } = provider.placement('exteriorFace', wall)!
    const vertices = uprightTriangles(group).flat()
    expect(vertices.length).toBeGreaterThan(0)
    for (const vertex of vertices) {
      const point = { plan: planOf(vertex), height: vertex.position[1] + FLOOR_ELEVATION }
      const onTheWall = wallFaceUv(point, { x: 0, y: -1 }, { tileSize, rotationDeg: 0 })
      expect(vertex.uv[1]).toBeCloseTo(onTheWall.v, UV_DIGITS)
    }
  })

  it('go on from the segment of the story below into the segment above', () => {
    const below = sampleChimneyNode({ bottom: 0, top: 3000 })
    const above = sampleChimneyNode({ bottom: 0, top: 1500 })

    const lower = buildChimneySegment(below, providerFor(below, commonBond(), 0))
    const upper = buildChimneySegment(above, providerFor(above, commonBond(), 3000))

    const vAt = (group: THREE.Group, height: number): number[] =>
      uprightTriangles(group)
        .flat()
        .filter((vertex) => Math.round(vertex.position[1]) === height)
        .map((vertex) => vertex.uv[1])
    const joined = [...vAt(lower, 3000), ...vAt(upper, 0)]
    expect(vAt(lower, 3000).length).toBeGreaterThan(0)
    expect(vAt(upper, 0).length).toBeGreaterThan(0)
    for (const v of joined) expect(v).toBeCloseTo(-3000 / MODULAR_TILE.height, UV_DIGITS)
  })

  it.each([
    { change: 'moved', corners: moved(SAMPLE_CORNERS, 1234, 567) },
    { change: 'turned by 30 degrees', corners: turned(SAMPLE_CORNERS, 30) },
    { change: 'resized to 800 by 500', corners: rectangle(800, 500) },
  ])('stay level and run on around the corners of a stack $change', ({ corners }) => {
    const group = stackIn(commonBond(), { corners, cap: CAP })

    expectLevelCourses(group, MODULAR_TILE.height)
    expectSidesRunOn(group, corners, MODULAR_TILE.width)
  })

  it('stay level and run on around the corners in the common brick of 1889', () => {
    const group = stackIn(commonBondOf1889(), { cap: CAP })

    expectLevelCourses(group, COMMON_1889_TILE.height)
    expectSidesRunOn(group, SAMPLE_CORNERS, COMMON_1889_TILE.width)
  })

  it('close around a default stack to within 2 mm of a whole number of bricks', () => {
    const corners = rectangle(DEFAULT_CHIMNEY_WIDTH_MM, DEFAULT_CHIMNEY_DEPTH_MM)

    const group = stackIn(commonBond(), { corners })

    const bricksAround = Math.max(
      ...uprightTriangles(group)
        .flat()
        .map((vertex) => vertex.uv[0]),
    )
    const { length, joint } = DEFAULT_BRICK_SIZE.brick
    const seamMm = Math.abs(bricksAround - Math.round(bricksAround)) * (length + joint)
    expect(Math.round(bricksAround)).toBe(12)
    expect(seamMm).toBeLessThan(2)
  })
})

describe('the material of a chimney stack by its paint entry', () => {
  it('draws the raster of its bond on every mesh', () => {
    const finish = commonBond()
    const entry = getEntry(builtinMasonryCladdings, finish.patternId)!
    const { pixels } = rasterPattern(drawnMotif(entry, finish), finish.colors)

    const group = stackIn(finish, { cap: CAP })

    const meshes = meshesOf(group)
    expect(meshes.length).toBeGreaterThan(0)
    for (const mesh of meshes) {
      const { map } = mesh.material as THREE.MeshStandardMaterial
      expect(map).toBeInstanceOf(THREE.DataTexture)
      expect((map as THREE.DataTexture).image.data).toEqual(pixels)
    }
  })

  it('keeps the plain masonry material on every mesh when it has no entry', () => {
    const provider = new PhysicalMaterialProvider({ paint: {} })

    const group = buildChimneySegment(sampleChimneyNode({ cap: CAP }), provider)

    const meshes = meshesOf(group)
    expect(meshes.length).toBeGreaterThan(0)
    for (const mesh of meshes) {
      expect((mesh.material as THREE.MeshStandardMaterial).map).toBeNull()
      expect(mesh.material).toBe(provider.material('masonry'))
    }
  })
})
