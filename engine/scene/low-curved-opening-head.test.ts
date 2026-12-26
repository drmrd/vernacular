import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { centeredOpening, horizontalWall, meshesOf } from './wall-test-support'
import { roleTriangles } from './wall-winding-test-support'

const THICKNESS = 114
const LENGTH = 1500
const LONG_WALL = 4000
const STORY = 2438
const SILL = 1500
const ON_PLANE_MM = 0.01
const AREA_SHARE = 0.005
const LOW_HEAD_AREA_SHARE = 0.05

/** The area under a drop arch 900 wide and 600 high: centers 175 past the middle, radius 625. */
const DROP_ARCH_AREA = 625 ** 2 * Math.acos(175 / 625) - 175 * 600

/** The area of the long face on the plane `z`; the end caps draw with a face role off it. */
function faceArea(meshes: readonly THREE.Mesh[], role: string, z: number): number {
  return meshes
    .flatMap((mesh) => roleTriangles(mesh, role))
    .filter(({ corners }) => corners.every((corner) => Math.abs(corner.z - z) < ON_PLANE_MM))
    .reduce((sum, { corners: [a, b, c] }) => sum + new THREE.Triangle(a, b, c).getArea(), 0)
}

describe('the wall around a window too low for its pointed head', () => {
  it('is whole everywhere but over the flattened arch', () => {
    const wall = horizontalWall({
      path: linePath({ x: 0, y: 0 }, { x: LENGTH, y: 0 }),
      height: STORY,
      thickness: THICKNESS,
    })
    const window = centeredOpening({
      type: 'lancet-window',
      center: { x: LENGTH / 2, y: 0 },
      width: 900,
      height: 600,
      sillHeight: 1500,
      hostThickness: THICKNESS,
    })
    const materials = new NeutralMaterialProvider()

    const meshes = meshesOf(buildFloorWalls({ walls: [wall], openings: [window], materials }))

    const expected = LENGTH * STORY - DROP_ARCH_AREA
    for (const [role, z] of [
      ['interiorFace', -THICKNESS / 2],
      ['exteriorFace', THICKNESS / 2],
    ] as const) {
      expect(Math.abs(faceArea(meshes, role, z) - expected)).toBeLessThan(expected * AREA_SHARE)
    }
  })
})

/** A window in the middle of the long wall. */
function longWallAround(type: string, width: number, height: number): THREE.Mesh[] {
  const wall = horizontalWall({
    path: linePath({ x: 0, y: 0 }, { x: LONG_WALL, y: 0 }),
    height: STORY,
    thickness: THICKNESS,
  })
  const window = centeredOpening({
    type,
    center: { x: LONG_WALL / 2, y: 0 },
    width,
    height,
    sillHeight: SILL,
    hostThickness: THICKNESS,
  })
  const materials = new NeutralMaterialProvider()
  return meshesOf(buildFloorWalls({ walls: [wall], openings: [window], materials }))
}

function revealCorners(meshes: readonly THREE.Mesh[]): THREE.Vector3[] {
  return meshes
    .flatMap((mesh) => roleTriangles(mesh, 'reveal'))
    .flatMap(({ corners }) => [...corners])
}

/** The area between a circular arc of the given rise and the straight line under it. */
function circularSegmentArea(width: number, rise: number): number {
  const half = width / 2
  const radius = (half ** 2 + rise ** 2) / (2 * rise)
  return radius ** 2 * Math.asin(half / radius) - half * (radius - rise)
}

// Each window is so low that its whole void is the segment under one flat arc.
describe.each([
  ['arched-window', 900, 150],
  ['arched-window', 2400, 120],
  ['arched-window', 1800, 44],
  ['lancet-window', 3000, 50],
])('the 3D wall around a flat %s head %i wide and %i high', (type, width, height) => {
  it('is cut up to the top of the opening', () => {
    const corners = revealCorners(longWallAround(type, width, height))

    expect(Math.max(...corners.map((corner) => corner.y))).toBeCloseTo(SILL + height)
  })

  it('loses from each long face the area under the arc', () => {
    const meshes = longWallAround(type, width, height)

    const segment = circularSegmentArea(width, height)
    for (const [role, z] of [
      ['interiorFace', -THICKNESS / 2],
      ['exteriorFace', THICKNESS / 2],
    ] as const) {
      const cut = LONG_WALL * STORY - faceArea(meshes, role, z)
      expect(Math.abs(cut - segment)).toBeLessThan(segment * LOW_HEAD_AREA_SHARE)
    }
  })
})

describe('the 3D cut of a curved head at its usual rise', () => {
  it.each([
    ['round-top-window', 19],
    ['arched-window', 13],
    ['lancet-window', 15],
  ])('turns through the same corners for a %s', (type, corners) => {
    const reveal = revealCorners(longWallAround(type, 900, 900))

    const inElevation = new Set(reveal.map(({ x, y }) => `${x.toFixed(3)},${y.toFixed(3)}`))

    expect(inElevation.size).toBe(corners)
  })
})
