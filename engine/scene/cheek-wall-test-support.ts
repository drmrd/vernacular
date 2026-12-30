import * as THREE from 'three'
import { expect } from 'vitest'

import type { PorchCheekWall } from '../../core'
import { RUN_MM, SLOPE_STARTS_MM } from '../../core/porch/porch-cheek-walls-test-support'
import type { SurfaceImagePlacement } from '../materials/material-provider'

import {
  type PlanTriangle,
  type PlanVertex,
  PORCH_PRECISION,
  planTrianglesOf,
  positionOfVertex,
  triangleIndicesOf,
  triangleNormals,
  uvOfVertex,
} from './porch-node-test-support'
import { planSurfaceUvs } from './surface-uvs'

/** A face whose normal rises or falls by more than this is a top or an underside. */
export const UPRIGHT_TOLERANCE = 0.01
const TETRAHEDRA_PER_PARALLELEPIPED = 6
/** Vertex positions are compared to 0.01 mm. */
const POSITIONS_PER_MM = 100

export const WALL_TILE: SurfaceImagePlacement = {
  tileSize: { width: 400, height: 300 },
  rotationDeg: 0,
  floorElevation: 3000,
}

/** A side profile of a wall as [distance out from the outline, height of the top] pairs. */
export type Profile = [number, number][]

export const DECK_TOP_MM = -450
/** The top of a sloped wall 200 high at the foot of the sample flight. */
const SLOPED_FOOT_TOP_MM = -812.5

/** The walls 200 high and sloped of the sample stone flight. */
export const SLOPED_PROFILE: Profile = [
  [0, DECK_TOP_MM],
  [SLOPE_STARTS_MM, DECK_TOP_MM],
  [RUN_MM, SLOPED_FOOT_TOP_MM],
]

/** The volume of a wall of this side profile over a bottom, of one thickness all along. */
export function volumeOfProfile(profile: Profile, bottom: number, thickness: number): number {
  return profile.slice(1).reduce((volume, [out, height], index) => {
    const [fromOut, fromHeight] = profile[index]!
    const meanHeight = (fromHeight + height) / 2 - bottom
    return volume + (out - fromOut) * meanHeight * thickness
  }, 0)
}

/** Each point of the top lines of a wall, at its own height and at the bottom of the wall. */
export const wallCorners = ({ startFace, endFace, bottom }: PorchCheekWall): PlanVertex[] =>
  [...startFace, ...endFace].flatMap(({ x, y, height }) => [
    { x, y, height },
    { x, y, height: bottom },
  ])

/** The volume the triangles of a mesh enclose; negative where they face inward. */
export const signedVolumeOf = (mesh: THREE.Mesh): number =>
  triangleIndicesOf(mesh).reduce((volume, corners) => {
    const [a, b, c] = corners.map((vertex) => positionOfVertex(mesh, vertex))
    return volume + a!.dot(b!.cross(c!)) / TETRAHEDRA_PER_PARALLELEPIPED
  }, 0)

const keyOf = ({ x, y, height }: PlanVertex): string =>
  [x, y, height].map((value) => Math.round(value * POSITIONS_PER_MM)).join(',')

const directedEdgesOf = ({ corners }: PlanTriangle): [string, string][] =>
  corners.map((from, index) => [keyOf(from), keyOf(corners[(index + 1) % corners.length]!)])

/**
 * The triangle edges that are not shared with exactly one other triangle running the other way.
 * A closed solid whose faces all face the same side has none.
 */
export function unpairedEdgesOf(mesh: THREE.Mesh): string[] {
  const edges = planTrianglesOf(mesh).flatMap(directedEdgesOf)
  const counts = new Map<string, number>()
  for (const [from, to] of edges) {
    counts.set(`${from} ${to}`, (counts.get(`${from} ${to}`) ?? 0) + 1)
  }
  return edges
    .filter(([from, to]) => counts.get(`${from} ${to}`) !== 1 || counts.get(`${to} ${from}`) !== 1)
    .map(([from, to]) => `${from} ${to}`)
}

/**
 * Every vertex of a top or an underside, level or sloped, carries the texture coordinates of a
 * floor or a ceiling; returns how many of them are on a sloped face.
 */
export function expectPlanUvs(mesh: THREE.Mesh, tile: SurfaceImagePlacement): number {
  const normals = triangleNormals(mesh)
  let sloped = 0
  triangleIndicesOf(mesh).forEach((corners, triangle) => {
    const rise = normals[triangle]!.y
    if (Math.abs(rise) <= UPRIGHT_TOLERANCE) return
    for (const vertex of corners) {
      const { x, y, z } = positionOfVertex(mesh, vertex)
      const [u, v] = planSurfaceUvs([x, y, z], rise > 0 ? 'up' : 'down', tile)
      const [actualU, actualV] = uvOfVertex(mesh, vertex)
      expect(actualU).toBeCloseTo(u!, PORCH_PRECISION)
      expect(actualV).toBeCloseTo(v!, PORCH_PRECISION)
      if (Math.abs(rise) < 1 - UPRIGHT_TOLERANCE) sloped += 1
    }
  })
  return sloped
}
