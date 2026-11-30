import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath, type Point, type WallSceneNode } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups } from '../testing'

import { buildWalls } from './wall-builder'
import { buildWallMesh } from './wall-prism'
import { buildFloorWallGraph } from './wall-scene-helpers'
import { wallSpanOf } from './wall-span'
import { surfaceTableOf } from './wall-surface-table'
import {
  HEIGHT,
  VOID_HEIGHT,
  centeredOpening,
  horizontalWall as baseWall,
  meshesOf,
} from './wall-test-support'
import { worldTriangles } from './wall-winding-test-support'

// A 5000 mm wall on a 3-4-5 slope, 120 mm thick, so every face corner is a whole millimeter.
const NEAR: Point = { x: 0, y: 0 }
const FAR: Point = { x: 3000, y: 4000 }
/** The point 3000 mm from NEAR, where the split graphs cut the wall. */
const SPLIT: Point = { x: 1800, y: 2400 }

const NEAR_LEFT = '-48,36'
const NEAR_RIGHT = '48,-36'
const SPLIT_LEFT = '1752,2436'
const SPLIT_RIGHT = '1848,2364'
const FAR_LEFT = '2952,4036'
const FAR_RIGHT = '3048,3964'
// The jambs of a 900 mm door centered 1500 mm from NEAR, on each side of the wall.
const JAMBS_LEFT = ['582,876', '1122,1596']
const JAMBS_RIGHT = ['678,804', '1218,1524']

const FULL = [0, HEIGHT]
const DOOR = [0, VOID_HEIGHT]

/** The "plan x,plan y,height" corners standing at every pairing of the points and heights. */
const at = (points: string[], heights: number[]): string[] =>
  points.flatMap((point) => heights.map((height) => `${point},${height}`))

const face = (role: string, side: 'left' | 'right' | null, ...corners: string[][]) => ({
  role,
  side,
  corners: corners.flat().sort(),
})

// Plan y runs along negative world z.
const planCorner = ({ x, y, z }: THREE.Vector3): string =>
  [x, -z, y].map((value) => Math.round(value) || 0).join(',')

/** Each material group of a wall mesh: its role, its paint side, and its drawn corners. */
const drawnFaces = (mesh: THREE.Mesh) => {
  mesh.updateMatrixWorld(true)
  const materials = mesh.material as THREE.Material[]
  return materialGroups(mesh.geometry).map((group) => {
    const surface = surfaceTableOf(mesh)?.[group.materialIndex]
    const corners = worldTriangles(mesh, group).flatMap((t) => t.corners.map(planCorner))
    return {
      role: materials[group.materialIndex]?.name,
      side: surface?.kind === 'wall-face' ? surface.side : null,
      corners: [...new Set(corners)].sort(),
    }
  })
}

/** The faces of a solid prism, given the plan corners at its first and second end. */
const prismFaces = (first: [string, string], second: [string, string]) => {
  const [firstLeft, firstRight] = first
  const [secondLeft, secondRight] = second
  const ring = [firstLeft, firstRight, secondLeft, secondRight]
  return [
    face('exteriorFace', null, at(first, FULL)),
    face('exteriorFace', null, at(second, FULL)),
    face('top', null, at(ring, [HEIGHT])),
    face('base', null, at(ring, [0])),
    face('interiorFace', 'left', at([firstLeft, secondLeft], FULL)),
    face('exteriorFace', 'right', at([firstRight, secondRight], FULL)),
  ]
}

/** The faces of the piece from NEAR to SPLIT with the door cut in it. */
const doorPieceFaces = (interior: 'left' | 'right') => {
  const exterior = interior === 'left' ? 'right' : 'left'
  const longFace = (side: 'left' | 'right'): string[][] =>
    side === 'left'
      ? [at([NEAR_LEFT, SPLIT_LEFT], FULL), at(JAMBS_LEFT, DOOR)]
      : [at([NEAR_RIGHT, SPLIT_RIGHT], FULL), at(JAMBS_RIGHT, DOOR)]
  const ring = [NEAR_LEFT, NEAR_RIGHT, SPLIT_LEFT, SPLIT_RIGHT]
  return [
    face('interiorFace', 'left', ...longFace(interior)),
    face('exteriorFace', 'right', ...longFace(exterior)),
    face('top', null, at(ring, [HEIGHT])),
    face('base', null, at(ring, [0])),
    face('exteriorFace', null, at(ring, FULL)),
    face('reveal', null, at([...JAMBS_LEFT, ...JAMBS_RIGHT], DOOR)),
  ]
}

const wallBetween = (start: Point, end: Point): WallSceneNode =>
  baseWall({ path: linePath(start, end) })

const doorOnTheSlope = (direction: 1 | -1) =>
  centeredOpening({
    center: { x: 900, y: 1200 },
    along: { x: 0.6 * direction, y: 0.8 * direction },
    normal: { x: -0.8 * direction, y: 0.6 * direction },
  })

/** Builds one wall on a chain of graph edges through `vertices`, in that order. */
const buildOnChain = (wall: WallSceneNode, vertices: Point[], direction?: 1 | -1) =>
  meshesOf(
    buildWalls({
      graph: {
        vertices,
        edges: vertices.slice(1).map((_, a) => ({ a, b: a + 1, wallId: 'w1' })),
      },
      walls: [wall],
      openingsByWall: new Map(direction ? [['w1', [doorOnTheSlope(direction)]]] : []),
      materials: new NeutralMaterialProvider(),
    }),
  )

const piecesOf = (meshes: THREE.Mesh[]) =>
  meshes.map((mesh) => ({ span: wallSpanOf(mesh), faces: drawnFaces(mesh) }))

describe('the prism of a wall by its direction in plan', () => {
  it('offsets a sloped wall square to its centerline, the interior face on its left', () => {
    const mesh = buildWallMesh(wallBetween(NEAR, FAR), new NeutralMaterialProvider())

    expect(drawnFaces(mesh)).toEqual(prismFaces([NEAR_LEFT, NEAR_RIGHT], [FAR_LEFT, FAR_RIGHT]))
  })

  it('swaps the ends and the long faces of a reversed wall', () => {
    const mesh = buildWallMesh(wallBetween(FAR, NEAR), new NeutralMaterialProvider())

    expect(drawnFaces(mesh)).toEqual(prismFaces([FAR_RIGHT, FAR_LEFT], [NEAR_RIGHT, NEAR_LEFT]))
  })
})

describe('the wall meshes of a floor by wall direction', () => {
  it('cuts a door into the first piece of a split sloped wall and measures both from its start', () => {
    const meshes = buildOnChain(wallBetween(NEAR, FAR), [NEAR, SPLIT, FAR], 1)

    expect(piecesOf(meshes)).toEqual([
      { span: { fromMm: 0, toMm: 3000 }, faces: doorPieceFaces('left') },
      {
        span: { fromMm: 3000, toMm: 5000 },
        faces: prismFaces([SPLIT_LEFT, SPLIT_RIGHT], [FAR_LEFT, FAR_RIGHT]),
      },
    ])
  })

  it('cuts the same door into a reversed wall and measures both pieces from the other end', () => {
    const meshes = buildOnChain(wallBetween(FAR, NEAR), [FAR, SPLIT, NEAR], -1)

    expect(piecesOf(meshes)).toEqual([
      {
        span: { fromMm: 0, toMm: 2000 },
        faces: prismFaces([FAR_RIGHT, FAR_LEFT], [SPLIT_RIGHT, SPLIT_LEFT]),
      },
      { span: { fromMm: 2000, toMm: 5000 }, faces: doorPieceFaces('right') },
    ])
  })

  it('measures from the wall start when the graph edges run against the wall', () => {
    const meshes = buildOnChain(wallBetween(NEAR, FAR), [FAR, SPLIT, NEAR])

    expect(meshes.map(wallSpanOf)).toEqual([
      { fromMm: 3000, toMm: 5000 },
      { fromMm: 0, toMm: 3000 },
    ])
  })
})

describe('a zero-length wall', () => {
  const POINT: Point = { x: 1000, y: 500 }
  const PRISM_VERTICES = 36 // 6 faces x 2 triangles x 3 vertices
  const zeroLength = wallBetween(POINT, POINT)

  /** How many vertices a mesh holds, and the distinct values they take on each world axis. */
  const positionsOf = (mesh: THREE.Mesh) => {
    const position = mesh.geometry.getAttribute('position')
    const vertices = Array.from({ length: position.count }, (_, vertex) => vertex)
    return {
      count: position.count,
      x: [...new Set(vertices.map((vertex) => position.getX(vertex)))],
      heights: [...new Set(vertices.map((vertex) => position.getY(vertex)))].sort((a, b) => a - b),
      z: [...new Set(vertices.map((vertex) => position.getZ(vertex)))],
    }
  }
  const UNDEFINED_IN_PLAN = { count: PRISM_VERTICES, x: [NaN], heights: FULL, z: [NaN] }

  it('builds a prism that has its heights but no defined position in plan', () => {
    const mesh = buildWallMesh(zeroLength, new NeutralMaterialProvider())

    expect(positionsOf(mesh)).toEqual(UNDEFINED_IN_PLAN)
  })

  it('adds no edge to the floor wall graph, so the floor builds no mesh for it', () => {
    const graph = buildFloorWallGraph([zeroLength])

    const group = buildWalls({
      graph,
      walls: [zeroLength],
      openingsByWall: new Map(),
      materials: new NeutralMaterialProvider(),
    })

    expect(graph.edges).toEqual([])
    expect(group.children).toEqual([])
  })

  it.each([
    ['without a door', undefined],
    ['with a door', 1 as const],
  ])('builds an undefined prism of empty span from a zero-length edge %s', (_, direction) => {
    const meshes = buildOnChain(zeroLength, [POINT, POINT], direction)

    expect(meshes.map(wallSpanOf)).toEqual([{ fromMm: 0, toMm: 0 }])
    expect(meshes.map(positionsOf)).toEqual([UNDEFINED_IN_PLAN])
  })
})
