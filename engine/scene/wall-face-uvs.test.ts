import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath, wallFaceUv } from '../../core'
import type { OpeningSceneNode, PlanarGraph, Point, SurfaceRef, WallSceneNode } from '../../core'
import type { MaterialProvider, SurfaceImagePlacement } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readPositions } from '../testing'

import { buildWalls } from './wall-builder'
import { surfaceTableOf } from './wall-surface-table'
import {
  HEIGHT,
  SPLIT_X,
  WALL_LENGTH,
  centeredOpening,
  horizontalWall,
  meshesOf,
  oneEdgeGraph,
} from './wall-test-support'
import { buildWallMesh } from './wall-prism'

const TILE = 600
const PRECISION = 5
const DOOR_HEIGHT = 2100
const UPPER_STORY_ELEVATION = 3000
type Side = 'left' | 'right'

const placementAt = (floorElevation: number): SurfaceImagePlacement => ({
  tileSize: { width: TILE, height: TILE },
  rotationDeg: 0,
  floorElevation,
})

/** A provider that lays an image on the long faces of the named sides only. */
class FaceImageProvider extends NeutralMaterialProvider implements MaterialProvider {
  constructor(
    private readonly sides: readonly Side[] = ['left', 'right'],
    private readonly floorElevation = 0,
  ) {
    super()
  }

  placement(_role: string, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    const imaged = ref?.kind === 'wall-face' && this.sides.includes(ref.side)
    return imaged ? placementAt(this.floorElevation) : undefined
  }
}

interface FaceVertex {
  world: THREE.Vector3
  u: number
  v: number
}

/** The vertices of the long face on `side`, with the coordinates written for them. */
const faceVertices = (mesh: THREE.Mesh, side: Side): FaceVertex[] => {
  const geometry = mesh.geometry as THREE.BufferGeometry
  const uv = geometry.getAttribute('uv')
  const positions = readPositions(geometry)
  const group = materialGroups(geometry).find((candidate) => {
    const ref = surfaceTableOf(mesh)?.[candidate.materialIndex]
    return ref?.kind === 'wall-face' && ref.side === side
  })
  if (uv === undefined) throw new Error('the wall mesh has no uv attribute')
  if (group === undefined) throw new Error(`the wall mesh has no ${side} face`)
  return positions.slice(group.start, group.start + group.count).map((position, offset) => ({
    world: new THREE.Vector3(position.x, position.y, position.z),
    u: uv.getX(group.start + offset),
    v: uv.getY(group.start + offset),
  }))
}

/** The coordinate `wallFaceUv` gives the world point of a vertex. */
const expectedUv = (
  world: THREE.Vector3,
  outwardNormal: Point,
  floorElevation = 0,
): { u: number; v: number } =>
  wallFaceUv(
    { plan: { x: world.x, y: -world.z }, height: world.y + floorElevation },
    outwardNormal,
    placementAt(floorElevation),
  )

const buildOne = (
  provider: MaterialProvider,
  openings: OpeningSceneNode[] = [],
  graph: PlanarGraph = oneEdgeGraph(),
): THREE.Mesh => {
  const group = buildWalls({
    graph,
    walls: [horizontalWall()],
    openingsByWall: openings.length > 0 ? new Map([['w1', openings]]) : new Map(),
    materials: provider,
  })
  const [mesh] = meshesOf(group)
  if (mesh === undefined) throw new Error('the wall mesh was not built')
  return mesh
}

// The wall runs along +x, so its left face stands at plan y > 0 and looks toward +y.
const LEFT_OUTWARD: Point = { x: 0, y: 1 }
const RIGHT_OUTWARD: Point = { x: 0, y: -1 }

describe('wall face texture coordinates', () => {
  it('a wall face with an image has one texture coordinate per vertex', () => {
    const mesh = buildOne(new FaceImageProvider())
    const geometry = mesh.geometry as THREE.BufferGeometry
    const uv = geometry.getAttribute('uv')

    expect(uv).toBeDefined()
    expect(uv?.itemSize).toBe(2)
    expect(uv?.count).toBe(geometry.getAttribute('position').count)
  })

  it('a wall with no image has no uv attribute', () => {
    const mesh = buildOne(new NeutralMaterialProvider())

    expect((mesh.geometry as THREE.BufferGeometry).getAttribute('uv')).toBeUndefined()
    expect(
      (
        buildWallMesh(horizontalWall(), new NeutralMaterialProvider())
          .geometry as THREE.BufferGeometry
      ).getAttribute('uv'),
    ).toBeUndefined()
  })

  it('the texture coordinates of a face follow its world position', () => {
    const mesh = buildWallMesh(horizontalWall(), new FaceImageProvider())

    const vertices = faceVertices(mesh, 'left')

    expect(vertices).toHaveLength(6)
    for (const { world, u, v } of vertices) {
      const expected = expectedUv(world, LEFT_OUTWARD)
      expect(u).toBeCloseTo(expected.u, PRECISION)
      expect(v).toBeCloseTo(expected.v, PRECISION)
    }
    const farEnd = vertices.find(({ world }) => world.x === WALL_LENGTH && world.y === HEIGHT)
    expect(farEnd?.u).toBeCloseTo(-WALL_LENGTH / TILE, PRECISION)
    expect(farEnd?.v).toBeCloseTo(-HEIGHT / TILE, PRECISION)
  })

  it('adds the floor elevation to the height', () => {
    const ground = faceVertices(buildWallMesh(horizontalWall(), new FaceImageProvider()), 'right')
    const upstairs = faceVertices(
      buildWallMesh(
        horizontalWall(),
        new FaceImageProvider(['left', 'right'], UPPER_STORY_ELEVATION),
      ),
      'right',
    )

    expect(ground).toHaveLength(6)
    expect(upstairs).toHaveLength(ground.length)
    upstairs.forEach((vertex, index) => {
      expect(vertex.v).toBeCloseTo(
        (ground[index]?.v ?? Number.NaN) - UPPER_STORY_ELEVATION / TILE,
        PRECISION,
      )
      expect(vertex.u).toBeCloseTo(ground[index]?.u ?? Number.NaN, PRECISION)
    })
  })

  it('collinear walls share a coordinate where they meet', () => {
    const graph: PlanarGraph = {
      vertices: [
        { x: 0, y: 0 },
        { x: SPLIT_X, y: 0 },
        { x: WALL_LENGTH, y: 0 },
      ],
      edges: [
        { a: 0, b: 1, wallId: 'w1' },
        { a: 2, b: 1, wallId: 'w2' },
      ],
    }
    const walls: WallSceneNode[] = [
      horizontalWall(),
      horizontalWall({
        id: 'wall:w2',
        path: linePath({ x: WALL_LENGTH, y: 0 }, { x: SPLIT_X, y: 0 }),
      }),
    ]

    const meshes = meshesOf(
      buildWalls({ graph, walls, openingsByWall: new Map(), materials: new FaceImageProvider() }),
    )
    const northFaceAtJoin = (id: string, side: Side): FaceVertex[] => {
      const mesh = meshes.find((candidate) => candidate.userData.entityId === id)
      if (mesh === undefined) throw new Error(`no mesh for ${id}`)
      return faceVertices(mesh, side).filter(({ world }) => Math.abs(world.x - SPLIT_X) < 1)
    }
    const drawnFirst = northFaceAtJoin('wall:w1', 'left')
    const drawnBackwards = northFaceAtJoin('wall:w2', 'right')

    expect(drawnFirst.length).toBeGreaterThan(0)
    expect(drawnBackwards.length).toBeGreaterThan(0)
    for (const { u } of [...drawnFirst, ...drawnBackwards]) {
      expect(u).toBeCloseTo(-SPLIT_X / TILE, PRECISION)
    }
  })

  it('a wall with a door keeps the same coordinates around the opening', () => {
    const door = centeredOpening({ height: DOOR_HEIGHT })
    const mesh = buildOne(new FaceImageProvider(), [door])

    for (const side of ['left', 'right'] as const) {
      const vertices = faceVertices(mesh, side)
      expect(vertices.length).toBeGreaterThan(6)
      for (const { world, u, v } of vertices) {
        const expected = expectedUv(world, side === 'left' ? LEFT_OUTWARD : RIGHT_OUTWARD)
        expect(u).toBeCloseTo(expected.u, PRECISION)
        expect(v).toBeCloseTo(expected.v, PRECISION)
      }
    }
  })

  it('only the face with an image gets coordinates', () => {
    const mesh = buildOne(new FaceImageProvider(['right']))

    const bare = faceVertices(mesh, 'left')
    const imaged = faceVertices(mesh, 'right')

    expect(bare.length).toBeGreaterThan(0)
    expect(bare.every(({ u, v }) => u === 0 && v === 0)).toBe(true)
    expect(imaged.some(({ u }) => Math.abs(u) > 1)).toBe(true)
  })
})
