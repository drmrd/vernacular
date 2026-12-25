import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { linePath } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildFloorWalls } from './wall-builder'
import { centeredOpening, horizontalWall, meshesOf } from './wall-test-support'
import { roleTriangles } from './wall-winding-test-support'

const THICKNESS = 114
const LENGTH = 1500
const STORY = 2438
const ON_PLANE_MM = 0.01
const AREA_SHARE = 0.005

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
