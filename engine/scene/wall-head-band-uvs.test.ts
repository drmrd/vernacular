import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { deriveSceneGraph, wallFaceUv, worldToPlan } from '../../core'
import type { Point, SurfaceRef } from '../../core'
import { houseFloor, houseProject, southBay } from '../../core/bay/bay-house-test-support'
import { sampleBowBay, sampleBoxBay } from '../../core/bay/bay-test-support'
import type { Bay } from '../../core/model/bay'
import type { SurfaceImagePlacement, SurfaceRole } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { faceVertices, type FaceVertex, type Side } from './surface-uvs-test-support'
import { buildFloorWalls } from './wall-builder'
import { isOverOpenStretch } from './wall-span'
import { meshesOf } from './wall-test-support'
import { roleTriangles } from './wall-winding-test-support'

const HOST = 'wall:south'
const HEAD_MM = 2200
const WALL_TOP_MM = 2700
const UPPER_FLOOR_ELEVATION_MM = 3000
/** Two vertices this close are at one place. */
const ONE_PLACE_MM = 0.1
const PRECISION = 5
const SIDES: readonly Side[] = ['left', 'right']
// The south wall runs along +x, so its left face looks into the house, toward plan +y.
const OUTWARD: Record<Side, Point> = { left: { x: 0, y: 1 }, right: { x: 0, y: -1 } }

const SQUARE_TILE: SurfaceImagePlacement = {
  tileSize: { width: 600, height: 600 },
  rotationDeg: 0,
  floorElevation: 0,
}

/** A provider that lays one image on every long wall face. */
class TiledFaceProvider extends NeutralMaterialProvider {
  constructor(private readonly tiling: SurfaceImagePlacement) {
    super()
  }

  placement(_role: SurfaceRole, ref?: SurfaceRef): SurfaceImagePlacement | undefined {
    return ref?.kind === 'wall-face' ? this.tiling : undefined
  }
}

/** The band over the open stretch of the bay, and the pieces of its host wall beside it. */
function hostWallOf(bay: Bay, tiling: SurfaceImagePlacement = SQUARE_TILE) {
  const { walls, openings } = deriveSceneGraph(houseProject(houseFloor([bay])))
  const group = buildFloorWalls({ walls, openings, materials: new TiledFaceProvider(tiling) })
  group.updateMatrixWorld(true)
  const host = meshesOf(group).filter((mesh) => mesh.userData.entityId === HOST)
  const [band, ...others] = host.filter(isOverOpenStretch)
  if (band === undefined || others.length > 0) throw new Error('expected one band')
  return { band, beside: host.filter((mesh) => !isOverOpenStretch(mesh)) }
}

/** Expects both long faces to count the image from the floor datum, as `wallFaceUv` does. */
function expectUvsOfTheirPlaces(band: THREE.Mesh, tiling: SurfaceImagePlacement): void {
  for (const side of SIDES) {
    const vertices = faceVertices(band, side)
    expect(vertices.length).toBeGreaterThan(0)
    for (const { world, u, v } of vertices) {
      const height = world.y + tiling.floorElevation
      const expected = wallFaceUv({ plan: worldToPlan(world), height }, OUTWARD[side], tiling)
      expect(u, `u on the ${side} face`).toBeCloseTo(expected.u, PRECISION)
      expect(v, `v on the ${side} face`).toBeCloseTo(expected.v, PRECISION)
    }
  }
}

/** One horizontal cap of the band: its role, its height, and whether it faces up (1) or down (-1). */
interface Cap {
  readonly role: 'base' | 'top'
  readonly height: number
  readonly up: 1 | -1
}

function expectCap(band: THREE.Mesh, { role, height, up }: Cap): void {
  const triangles = roleTriangles(band, role)
  expect(triangles.length, `triangles of the ${role}`).toBeGreaterThan(0)
  for (const { corners, winding } of triangles) {
    expect(winding.y, `facing of the ${role}`).toBeCloseTo(up, PRECISION)
    for (const corner of corners) {
      expect(corner.y, `height of the ${role}`).toBeCloseTo(height, 1)
    }
  }
}

/** The pairs of a vertex of the band and a vertex of a piece beside it that stand at one place. */
function sharedPlaces(band: FaceVertex[], beside: FaceVertex[]): [FaceVertex, FaceVertex][] {
  return band.flatMap((vertex) =>
    beside
      .filter((other) => other.world.distanceTo(vertex.world) < ONE_PLACE_MM)
      .map((other): [FaceVertex, FaceVertex] => [vertex, other]),
  )
}

describe('the image on the band of host wall over a bay with a head', () => {
  it.each([
    [2200, 0],
    [2050, 0],
    [2100, 0],
    [2200, UPPER_FLOOR_ELEVATION_MM],
    [2050, UPPER_FLOOR_ELEVATION_MM],
    [2100, UPPER_FLOOR_ELEVATION_MM],
  ])(
    'counts from the floor with a head at %d mm on a floor %d mm up',
    (headHeight, floorElevation) => {
      const tiling = { ...SQUARE_TILE, floorElevation }

      const { band } = hostWallOf(southBay({ headHeight }), tiling)

      expectUvsOfTheirPlaces(band, tiling)
    },
  )

  it.each<[string, Bay]>([
    ['a box bay', sampleBoxBay({ side: 'negative', headHeight: HEAD_MM })],
    ['a bow of 9 facets', sampleBowBay({ side: 'negative', segments: 9, headHeight: HEAD_MM })],
  ])('counts from the floor over %s', (_, bay) => {
    const { band } = hostWallOf(bay)

    expectUvsOfTheirPlaces(band, SQUARE_TILE)
  })

  it.each<[string, SurfaceImagePlacement]>([
    ['a square tile', SQUARE_TILE],
    ['a tile turned by 45 degrees', { ...SQUARE_TILE, rotationDeg: 45 }],
    ['a tile of 610 by 203 mm', { ...SQUARE_TILE, tileSize: { width: 610, height: 203 } }],
  ])('runs on into the wall beside it without a step, with %s', (_, tiling) => {
    const { band, beside } = hostWallOf(southBay({ headHeight: HEAD_MM }), tiling)

    for (const side of SIDES) {
      const pieces = beside.flatMap((mesh) => faceVertices(mesh, side))
      const shared = sharedPlaces(faceVertices(band, side), pieces)
      const ends = new Set(shared.map(([vertex]) => Math.round(vertex.world.x)))
      expect(ends.size, `both ends of the band on the ${side} face`).toBe(2)
      for (const [vertex, other] of shared) {
        expect(vertex.u, `u on the ${side} face`).toBeCloseTo(other.u, PRECISION)
        expect(vertex.v, `v on the ${side} face`).toBeCloseTo(other.v, PRECISION)
      }
    }
  })

  it.each([2200, 2050, 2100])(
    'stands from a head at %d mm to the top of the wall',
    (headHeight) => {
      const { band } = hostWallOf(southBay({ headHeight }))

      const bounds = new THREE.Box3().setFromObject(band)

      expect(bounds.min.y).toBeCloseTo(headHeight, 1)
      expect(bounds.max.y).toBeCloseTo(WALL_TOP_MM, 1)
      expectCap(band, { role: 'base', height: headHeight, up: -1 })
      expectCap(band, { role: 'top', height: WALL_TOP_MM, up: 1 })
    },
  )
})
