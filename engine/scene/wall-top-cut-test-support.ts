import * as THREE from 'three'
import { expect } from 'vitest'

import {
  linePath,
  MITER_LIMIT,
  planToWorld,
  worldToPlan,
  type Point,
  type RoofPoint,
  type WallFootprint,
  type WallSceneNode,
} from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { materialGroups, readPositions } from '../testing'

import { buildWallPrism } from './wall-prism'
import { surfaceTableOf } from './wall-surface-table'
import { HALF_THICKNESS, horizontalWall } from './wall-test-support'

/** The gap that a cut top keeps under the roof. */
export const UNDER_THE_ROOF = 0.1
export const OUTER = -HALF_THICKNESS
export const INNER = HALF_THICKNESS
/** How far the cut of a wall can reach past an end: the longest miter. */
export const REACH = MITER_LIMIT * HALF_THICKNESS

export const EXTERIOR = { x: 0, y: -1 }
export const INTERIOR = { x: 0, y: 1 }
export const BACK = { x: -1, y: 0 }
export const AHEAD = { x: 1, y: 0 }

export const at = (x: number, y: number, height: number): RoofPoint => ({ x, y, height })

export function square(from: number, to: number): WallFootprint {
  return {
    aPlus: { x: from, y: INNER },
    aMinus: { x: from, y: OUTER },
    bPlus: { x: to, y: INNER },
    bMinus: { x: to, y: OUTER },
  }
}

export function alongX(from: number, to: number): { start: Point; end: Point } {
  return { start: { x: from, y: 0 }, end: { x: to, y: 0 } }
}

/** A rigid motion of the plan, so one case can be built along an axis and at a slant. */
export interface Placement {
  toPlan(local: Point): Point
  toLocal(plan: Point): Point
}

export const ALONG_X: Placement = { toPlan: (local) => local, toLocal: (plan) => plan }

function rigidMotion(cosine: number, sine: number, offset: Point): Placement {
  return {
    toPlan: ({ x, y }) => ({
      x: cosine * x - sine * y + offset.x,
      y: sine * x + cosine * y + offset.y,
    }),
    toLocal: ({ x, y }) => ({
      x: cosine * (x - offset.x) + sine * (y - offset.y),
      y: cosine * (y - offset.y) - sine * (x - offset.x),
    }),
  }
}

const COSINE = 0.8
const SINE = 0.6
export const AT_A_SLANT = rigidMotion(COSINE, SINE, { x: 1137.3, y: 259.7 })

export function turnedBy(radians: number, offset: Point): Placement {
  return rigidMotion(Math.cos(radians), Math.sin(radians), offset)
}

/** A wall in its own frame: its path along x, its thickness across y. */
export interface CutWallCase {
  start: Point
  end: Point
  footprint: WallFootprint
  topCut?: RoofPoint[][]
}

export function buildCutWall(wall: CutWallCase, placement: Placement = ALONG_X): THREE.Mesh {
  const place = (point: Point): Point => placement.toPlan(point)
  const node = placedWall(wall, placement)
  const { aPlus, aMinus, bPlus, bMinus } = wall.footprint
  const footprint = {
    aPlus: place(aPlus),
    aMinus: place(aMinus),
    bPlus: place(bPlus),
    bMinus: place(bMinus),
  }
  return buildWallPrism(node, footprint, new NeutralMaterialProvider())
}

export function placedWall(
  { start, end, topCut }: Pick<CutWallCase, 'start' | 'end' | 'topCut'>,
  placement: Placement,
): WallSceneNode {
  const place = (point: Point): Point => placement.toPlan(point)
  const placed = topCut?.map((piece) =>
    piece.map((corner) => ({ ...place(corner), height: corner.height })),
  )
  return horizontalWall({
    path: linePath(place(start), place(end)),
    ...(placed !== undefined && { topCut: placed }),
  })
}

/** One drawn triangle, placed in the world as if the wall ran along plan x. */
export interface DrawnTriangle {
  corners: THREE.Vector3[]
  /** The unit outward normal. */
  normal: THREE.Vector3
  area: number
  role: string
  /** The paint side of the wall face that a pick resolves to, if it is one. */
  side: string | undefined
}

const CORNERS = 3

export function drawnTriangles(mesh: THREE.Mesh, placement: Placement = ALONG_X): DrawnTriangle[] {
  mesh.updateMatrixWorld(true)
  const materials = mesh.material as THREE.Material[]
  const positions = readPositions(mesh.geometry).map((at) => {
    const world = new THREE.Vector3(at.x, at.y, at.z).applyMatrix4(mesh.matrixWorld)
    const local = planToWorld(placement.toLocal(worldToPlan(world)), world.y)
    return new THREE.Vector3(local.x, local.y, local.z)
  })
  return materialGroups(mesh.geometry).flatMap((group) => {
    const ref = surfaceTableOf(mesh)?.[group.materialIndex]
    const role = materials[group.materialIndex]?.name ?? ''
    const side = ref?.kind === 'wall-face' ? ref.side : undefined
    return Array.from({ length: group.count / CORNERS }, (_, index) => {
      const first = group.start + index * CORNERS
      const corners = positions.slice(first, first + CORNERS)
      const triangle = new THREE.Triangle(corners[0], corners[1], corners[2])
      const normal = triangle.getNormal(new THREE.Vector3())
      return { corners, normal, area: triangle.getArea(), role, side }
    })
  })
}

const SAME_CORNER_MM = 0.01

/**
 * The directed edges that no triangle runs back along. A closed surface has none: a corner of one
 * face partway along the edge of another leaves some, and so does a step with no face to close it.
 */
export function openEdges(triangles: readonly DrawnTriangle[]): string[] {
  const welded: THREE.Vector3[] = []
  const idOf = (corner: THREE.Vector3): number => {
    const found = welded.findIndex((other) => other.distanceTo(corner) < SAME_CORNER_MM)
    return found >= 0 ? found : welded.push(corner) - 1
  }
  const unmatched = new Map<string, number>()
  for (const { corners } of triangles) {
    const ids = corners.map(idOf)
    if (new Set(ids).size < CORNERS) continue
    ids.forEach((from, index) => {
      const to = ids[(index + 1) % CORNERS]!
      const back = `${to} ${from}`
      const waiting = unmatched.get(back) ?? 0
      if (waiting > 0) unmatched.set(back, waiting - 1)
      else unmatched.set(`${from} ${to}`, (unmatched.get(`${from} ${to}`) ?? 0) + 1)
    })
  }
  const describe = (id: string): string => {
    const corner = welded[Number(id)]!
    const { x, y } = worldToPlan(corner)
    return `(${x.toFixed(1)}, ${y.toFixed(1)} at ${corner.y.toFixed(1)})`
  }
  return [...unmatched]
    .filter(([, count]) => count > 0)
    .map(([edge]) => edge.split(' ').map(describe).join(' to '))
}

/** A triangle below this area is a sliver whose normal is rounding noise. */
const SLIVER_AREA_MM2 = 1
/** Areas of faces are compared to 5 square millimeters; 0.1 mm over a long face is far more. */
const AREA_DIGITS = -1
const HEIGHT_DIGITS = 2
const FACING = 0.99
/** The least upward part of the normal of a top, which may slope. */
const UPWARD = 0.5

const totalArea = (triangles: readonly DrawnTriangle[]): number =>
  triangles.reduce((sum, triangle) => sum + triangle.area, 0)

/**
 * The upward triangles are the top of the wall and no others are. They cover the ground once, each
 * at the height that `heightAt` gives its corners. `middle` tells which piece a triangle is on.
 */
export function expectCap(
  triangles: readonly DrawnTriangle[],
  groundArea: number,
  heightAt: (corner: Point, middle: Point) => number,
): void {
  const solid = triangles.filter((triangle) => triangle.area > SLIVER_AREA_MM2)
  const up = solid.filter((triangle) => triangle.normal.y > UPWARD)
  expect(solid.filter((triangle) => triangle.role === 'top')).toEqual(up)
  let covered = 0
  for (const { corners, area, normal } of up) {
    covered += area * normal.y
    const middle = new THREE.Triangle(corners[0], corners[1], corners[2]).getMidpoint(
      new THREE.Vector3(),
    )
    for (const corner of corners) {
      const plan = worldToPlan(corner)
      const where = `top at ${plan.x.toFixed(1)}, ${plan.y.toFixed(1)}`
      const expected = heightAt(plan, worldToPlan(middle))
      expect(corner.y, where).toBeCloseTo(expected, HEIGHT_DIGITS)
    }
  }
  expect(covered).toBeCloseTo(groundArea, AREA_DIGITS)
}

/**
 * The triangles in one upright plane that look along the plan direction `normal`, `offset` along it
 * from the origin.
 */
export function upright(
  triangles: readonly DrawnTriangle[],
  normal: Point,
  offset: number,
): DrawnTriangle[] {
  const { x, y, z } = planToWorld(normal, 0)
  const outward = new THREE.Vector3(x, y, z)
  return triangles.filter(
    (triangle) =>
      triangle.area > SLIVER_AREA_MM2 &&
      triangle.normal.dot(outward) > FACING &&
      triangle.corners.every((corner) => Math.abs(corner.dot(outward) - offset) < SAME_CORNER_MM),
  )
}

export function expectArea(triangles: readonly DrawnTriangle[], area: number): void {
  expect(totalArea(triangles)).toBeCloseTo(area, AREA_DIGITS)
}

/** A long face of the wall, which carries the role and the paint side of its side of the wall. */
export function expectFace(face: DrawnTriangle[], area: number, side: 'left' | 'right'): void {
  expectArea(face, area)
  const role = side === 'left' ? 'interiorFace' : 'exteriorFace'
  expect(new Set(face.map((triangle) => triangle.role))).toEqual(new Set([role]))
  expect(new Set(face.map((triangle) => triangle.side))).toEqual(new Set([side]))
}

/** For a face across the wall or at a step, which draws either of the two roles of the long faces. */
export function expectWallSurface(face: DrawnTriangle[], area: number): void {
  expectArea(face, area)
  for (const { role, side } of face) {
    expect(['interiorFace', 'exteriorFace']).toContain(role)
    expect(side).toBeUndefined()
  }
}
