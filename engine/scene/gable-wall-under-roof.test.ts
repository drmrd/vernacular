import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  LENGTH_TOLERANCE_MM,
  type GableWallNode,
  type GableWallPart,
  type RoofSceneNode,
} from '../../core'
import { oneStory, shortGableRoof } from '../../core/roof/joined-roof-samples-test-support'
import { GABLE_KINDS, sampleRoof, SHED_KINDS } from '../../core/roof/roof-samples-test-support'
import {
  nodeOf,
  skewedGableRoof,
  wallOf,
} from '../../core/scene/roof-gable-wall-parts-test-support'
import { materialGroups } from '../testing'

import { materialNameOf, RecordingProvider } from './recording-provider-test-support'
import { buildGableWalls } from './roof-gable-builder'
import { surfaceTableOf } from './wall-surface-table'
import { meshesOf } from './wall-test-support'

const AREA_OF_NOTHING_MM2 = 1
const ON_THE_FACE_MM = 0.01
const TENTHS = 10
const CORNERS_PER_TRIANGLE = 3
const TOP_MATERIAL_INDEX = 3

interface Vertex {
  x: number
  y: number
  height: number
}

const meshesOfNode = (node: RoofSceneNode): THREE.Mesh[] =>
  meshesOf(buildGableWalls(node, new RecordingProvider(), undefined))

const gableMeshesOf = (node: RoofSceneNode, wall: GableWallNode): THREE.Mesh[] =>
  meshesOfNode({ ...node, gableWalls: [wall] })

/** The corners of the mesh's triangles, in drawing order, as plan places and heights. */
const drawnVertices = ({ geometry }: THREE.Mesh): Vertex[] => {
  const position = geometry.getAttribute('position')
  const index = geometry.getIndex()
  return Array.from({ length: index?.count ?? position.count }, (_, offset) => {
    const vertex = index === null ? offset : index.getX(offset)
    return { x: position.getX(vertex), y: -position.getZ(vertex), height: position.getY(vertex) }
  })
}

/** The corners that the mesh draws with its top material. */
const topVertices = (mesh: THREE.Mesh): Vertex[] => {
  const drawn = drawnVertices(mesh)
  return materialGroups(mesh.geometry)
    .filter(({ materialIndex }) => materialIndex === TOP_MATERIAL_INDEX)
    .flatMap(({ start, count }) => drawn.slice(start, start + count))
}

const keyOf = ({ x, y, height }: Vertex): string =>
  [x, y, height].map((value) => Math.round(Math.fround(value) * TENTHS) + 0).join(',')

const distinct = (vertices: readonly Vertex[]): string =>
  [...new Set(vertices.map(keyOf))].sort().join(' ')

/** The places a solid over the part has: each corner at its bottom and at its top. */
const solidOf = ({ corners }: GableWallPart): string =>
  distinct(
    corners.flatMap(({ point, bottom, top }) => [
      { ...point, height: bottom },
      { ...point, height: top },
    ]),
  )

type Face = 'inside' | 'outside'

/** The heights of the mesh vertices on one face of the wall on an edge. */
const heightsOnFace = (node: RoofSceneNode, edgeId: string, face: Face): number[] => {
  const wall = wallOf(node, edgeId)
  const { from, to, centerOffset, thickness } = wall
  const across = centerOffset + (face === 'inside' ? thickness : -thickness) / 2
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const inward = { x: (from.y - to.y) / length, y: (to.x - from.x) / length }
  return gableMeshesOf(node, wall)
    .flatMap(drawnVertices)
    .filter(({ x, y }) => {
      const offset = (x - from.x) * inward.x + (y - from.y) * inward.y
      return Math.abs(offset - across) < ON_THE_FACE_MM
    })
    .map(({ height }) => height)
}

/** The mesh's triangles that have an area, each as three world points. */
const trianglesOf = (mesh: THREE.Mesh): THREE.Triangle[] => {
  const points = drawnVertices(mesh).map(({ x, y, height }) => new THREE.Vector3(x, height, -y))
  return Array.from({ length: points.length / CORNERS_PER_TRIANGLE }, (_, triangle) => {
    const first = triangle * CORNERS_PER_TRIANGLE
    return new THREE.Triangle(points[first], points[first + 1], points[first + 2])
  }).filter((triangle) => triangle.getArea() > AREA_OF_NOTHING_MM2)
}

const pointKey = ({ x, y, z }: THREE.Vector3): string => keyOf({ x, y: z, height: y })

/** The edges that are not walked exactly once in each direction, as a closed surface walks them. */
const openEdges = (triangles: readonly THREE.Triangle[]): string[] => {
  const walks = new Map<string, number>()
  for (const { a, b, c } of triangles) {
    const [first, second, third] = [pointKey(a), pointKey(b), pointKey(c)]
    for (const edge of [`${first}>${second}`, `${second}>${third}`, `${third}>${first}`]) {
      walks.set(edge, (walks.get(edge) ?? 0) + 1)
    }
  }
  return [...walks.keys()].filter((edge) => {
    const back = edge.split('>').reverse().join('>')
    return walks.get(edge) !== 1 || walks.get(back) !== 1
  })
}

/** Positive when the triangles of a closed surface face away from what it holds. */
const signedVolume = (triangles: readonly THREE.Triangle[]): number =>
  triangles.reduce((sum, { a, b, c }) => sum + a.dot(b.clone().cross(c)), 0)

const CASES = [
  {
    name: 'a shed roof',
    node: () => nodeOf(oneStory([sampleRoof(SHED_KINDS)]), 'roof-sample'),
    roofAt: (_x: number, y: number) => 2700 + 0.5 * y,
    edgeId: 'north',
    highestInside: 5671.5,
  },
  {
    name: 'a gable roof whose eaves are not square to it',
    node: () => nodeOf(oneStory([skewedGableRoof()]), 'roof-skewed'),
    roofAt: (x: number, y: number) =>
      Math.min(2700 + 0.5 * y, 2700 + (0.5 * (x - 5 * y + 20000)) / Math.sqrt(26)),
    edgeId: 'east',
    highestInside: 2700 + (0.5 * 29943) / (5 + Math.sqrt(26)),
  },
  {
    name: 'a gable roof that ends on another roof',
    node: () => nodeOf(oneStory([sampleRoof(GABLE_KINDS), shortGableRoof()]), 'roof-gable'),
    roofAt: (x: number) => 2700 + 0.5 * Math.min(x - 3000, 7000 - x),
    edgeId: 'north',
    highestInside: 3700,
  },
]

describe.each(CASES)('the gable walls of $name', ({ node, roofAt, edgeId, highestInside }) => {
  it('have nothing above the roof plane over it', () => {
    const vertices = meshesOfNode(node()).flatMap(drawnVertices)

    const above = vertices.filter(({ x, y, height }) => height > roofAt(x, y) + LENGTH_TOLERANCE_MM)

    expect(vertices.length).toBeGreaterThan(0)
    expect(above).toEqual([])
  })

  it(`rise on the inside face of the ${edgeId} side to the roof plane there`, () => {
    const heights = heightsOnFace(node(), edgeId, 'inside')

    expect(Math.max(...heights)).toBeCloseTo(highestInside, 2)
  })

  it('are one mesh for each part, from the bottom to the top of its corners', () => {
    const roof = node()
    const parts = roof.gableWalls.flatMap((wall) => wall.parts)

    const meshes = meshesOfNode(roof)

    expect(meshes.map((mesh) => distinct(drawnVertices(mesh))).sort()).toEqual(
      parts.map(solidOf).sort(),
    )
  })

  it('draw the face in the roof plane with the top material', () => {
    const tops = meshesOfNode(node()).map(topVertices)

    expect(tops.length).toBeGreaterThan(0)
    for (const vertices of tops) {
      expect(vertices.length).toBeGreaterThan(0)
      for (const { x, y, height } of vertices) {
        expect(Math.abs(height - roofAt(x, y))).toBeLessThanOrEqual(LENGTH_TOLERANCE_MM)
      }
    }
  })

  it('are closed solids that face outward', () => {
    const solids = meshesOfNode(node()).map(trianglesOf)

    expect(solids.length).toBeGreaterThan(0)
    for (const triangles of solids) {
      expect(openEdges(triangles)).toEqual([])
      expect(signedVolume(triangles)).toBeGreaterThan(0)
    }
  })
})

describe('a gable wall that ends on another roof', () => {
  it('stands on that roof at each face', () => {
    const node = nodeOf(oneStory([sampleRoof(GABLE_KINDS), shortGableRoof()]), 'roof-gable')

    const inside = heightsOnFace(node, 'north', 'inside')
    const outside = heightsOnFace(node, 'north', 'outside')

    expect(Math.min(...inside)).toBeCloseTo(3171.5, 2)
    expect(Math.min(...outside)).toBeCloseTo(3228.5, 2)
  })
})

describe('a part of a gable wall that has no outside face', () => {
  it('keeps the outside, inside, junction, and top groups in that order', () => {
    const node = nodeOf(oneStory([skewedGableRoof()]), 'roof-skewed')
    const wall = wallOf(node, 'east')
    const part = wall.parts.find(({ sides }) => !sides.includes('outside'))!

    const mesh = gableMeshesOf(node, wall).find(
      (each) => distinct(drawnVertices(each)) === solidOf(part),
    )

    expect(mesh, 'the mesh of the part with no outside face').toBeDefined()
    expect((mesh!.material as THREE.Material[]).map(({ name }) => name)).toEqual([
      materialNameOf('exteriorFace', wall.outside),
      materialNameOf('interiorFace', wall.inside),
      materialNameOf('junction'),
      materialNameOf('top'),
    ])
    expect(surfaceTableOf(mesh!)).toEqual([wall.outside, wall.inside, null, null])
    expect(materialGroups(mesh!.geometry).map(({ materialIndex }) => materialIndex)).toEqual([
      0, 1, 2, 3,
    ])
  })
})
