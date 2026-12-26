import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { pointInPolygon, type PorchCheekWall } from '../../core'
import type { Porch } from '../../core/model/porch'
import {
  onRaisedPiers,
  RUN_MM,
  SLOPED,
  walled,
} from '../../core/porch/porch-cheek-walls-test-support'
import { flightOf, GRADE_MM } from '../../core/porch/porch-flight-test-support'

import { cheekWallFaces } from './cheek-wall-faces'
import {
  type Profile,
  DECK_TOP_MM,
  SLOPED_PROFILE,
  UPRIGHT_TOLERANCE,
  WALL_TILE,
  expectPlanUvs,
  signedVolumeOf,
  unpairedEdgesOf,
  volumeOfProfile,
  wallCorners,
} from './cheek-wall-test-support'
import { COMPONENTS_PER_UV, COMPONENTS_PER_VERTEX } from './geometry-utils'
import {
  type PlanTriangle,
  type PlanVertex,
  expectMeshOnCorners,
  expectWallFaceUvs,
  PORCH_PRECISION,
  planAreaOfTriangle,
  planTrianglesOf,
} from './porch-node-test-support'

const THICKNESS_MM = 200
/** How far a deck end behind raised piers reaches back over the outline. */
const SETBACK_MM = 10
/** Behind the outline the outer face of a wall at a corner runs to the corner of the solid deck. */
const CORNER_END_AREA_MM2 = ((THICKNESS_MM + (THICKNESS_MM - SETBACK_MM)) / 2) * SETBACK_MM
/** Plan points inside the start wall of the sample flight, off any diagonal of its faces. */
const INSIDE_X = [2413.7, 2500.3, 2586.1]
const INSIDE_Y = [-7.3, -151.9, -305.2, -577.7, -833.1]

const volumeOf = (profile: Profile): number => volumeOfProfile(profile, GRADE_MM, THICKNESS_MM)

const wallsOf = (porch: Porch): PorchCheekWall[] => {
  const { cheekWalls } = flightOf(porch)
  expect(cheekWalls).toHaveLength(2)
  return cheekWalls
}

const meshOfWall = (wall: PorchCheekWall): THREE.Mesh => {
  const { positions, uvsFor } = cheekWallFaces(wall)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, COMPONENTS_PER_VERTEX),
  )
  geometry.setAttribute(
    'uv',
    new THREE.Float32BufferAttribute(uvsFor(WALL_TILE), COMPONENTS_PER_UV),
  )
  return new THREE.Mesh(geometry)
}

const isAt = (corner: PlanVertex, point: PlanVertex): boolean =>
  Math.hypot(corner.x - point.x, corner.y - point.y, corner.height - point.height) < 0.01

/** How many of these triangles lie over or under each of the sample points of the start wall. */
const coversOf = (triangles: PlanTriangle[]): number[] =>
  INSIDE_X.flatMap((x) =>
    INSIDE_Y.map(
      (y) => triangles.filter(({ corners }) => pointInPolygon({ x, y }, corners)).length,
    ),
  )

const planAreaOf = (triangles: PlanTriangle[]): number =>
  triangles.reduce((sum, triangle) => sum + planAreaOfTriangle(triangle), 0)

const EVERY_POINT_ONCE = Array<number>(INSIDE_X.length * INSIDE_Y.length).fill(1)

describe('cheekWallFaces', () => {
  it.each<[string, Porch, number]>([
    ['a wall that is level and then falls', walled(), volumeOf(SLOPED_PROFILE)],
    [
      'a sloped wall of two points',
      walled({ cheekWalls: { ...SLOPED, height: 0 } }),
      volumeOf([
        [0, -450],
        [RUN_MM, -1012.5],
      ]),
    ],
    [
      'a level wall',
      walled({ cheekWalls: { ...SLOPED, top: 'level', height: 100 } }),
      volumeOf([
        [0, -537.5],
        [RUN_MM, -537.5],
      ]),
    ],
    [
      'a wall on the west edge',
      walled({ edgeId: 'west', position: 1200 }),
      volumeOf(SLOPED_PROFILE),
    ],
    [
      'a wall that reaches back behind raised piers',
      onRaisedPiers(),
      volumeOf([[-SETBACK_MM, DECK_TOP_MM], ...SLOPED_PROFILE]),
    ],
    [
      'a wall that reaches back to a corner of the solid deck',
      onRaisedPiers({ width: 6000 }),
      volumeOf(SLOPED_PROFILE) + CORNER_END_AREA_MM2 * (DECK_TOP_MM - GRADE_MM),
    ],
  ])('closes %s into a solid that faces outward', (_wall, porch, volume) => {
    for (const wall of wallsOf(porch)) {
      const mesh = meshOfWall(wall)

      expect(unpairedEdgesOf(mesh)).toStrictEqual([])
      expect(signedVolumeOf(mesh) / volume).toBeCloseTo(1, 4)
    }
  })

  it('puts every vertex on a point of a top line, at its height or at the bottom', () => {
    for (const wall of wallsOf(walled())) {
      expectMeshOnCorners(meshOfWall(wall), wallCorners(wall))
    }
  })

  it('covers the strip between the top lines once with the top and once with the underside', () => {
    const [wall] = wallsOf(walled())
    const triangles = planTrianglesOf(meshOfWall(wall!))
    const tops = triangles.filter(({ normal }) => normal.y > UPRIGHT_TOLERANCE)
    const undersides = triangles.filter(({ normal }) => normal.y < -UPRIGHT_TOLERANCE)

    for (const covering of [tops, undersides]) {
      expect(planAreaOf(covering)).toBeCloseTo(THICKNESS_MM * RUN_MM, 0)
      expect(coversOf(covering)).toStrictEqual(EVERY_POINT_ONCE)
    }
    const topPoints = [...wall!.startFace, ...wall!.endFace]
    for (const corner of tops.flatMap(({ corners }) => corners)) {
      expect(topPoints.some((point) => isAt(corner, point))).toBe(true)
    }
    for (const { corners, normal } of undersides) {
      expect(normal.y).toBeCloseTo(-1, PORCH_PRECISION)
      for (const corner of corners) expect(corner.height).toBeCloseTo(GRADE_MM, PORCH_PRECISION)
    }
  })

  it('gives the upright faces wall-face coordinates and the top and underside plan ones', () => {
    const [wall] = wallsOf(walled())

    const mesh = meshOfWall(wall!)

    expect(expectWallFaceUvs(mesh, WALL_TILE, PORCH_PRECISION)).toBeGreaterThan(0)
    expect(expectPlanUvs(mesh, WALL_TILE)).toBeGreaterThan(0)
  })
})
