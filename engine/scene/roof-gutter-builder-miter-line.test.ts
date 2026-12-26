import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { builtinGutterLiners, type Point, type Roof, type SurfaceRef } from '../../core'
import { HOUSE_GUTTER } from '../../core/roof/roof-gutter-samples-test-support'
import { FINISH_KINDS } from '../materials/finish-kinds-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'

import { buildRoofGutters } from './roof-gutter-builder'
import {
  drawnLinesOf,
  SHARED_MM,
  TWO_MITERED_GUTTERS,
  writtenLine,
  type LineEnds,
} from './roof-gutter-edge-lines-test-support'
import { gutteredRoofNode } from './roof-gutter-node-test-support'
import { meshesOf } from './wall-test-support'

/** How far above or below a floor a line may stand and still show the miter of that floor. */
const NEAR_MM = 3
/** How far a line must stand above a floor so that the two do not tie in depth. */
const CLEAR_MM = 0.5
/** The least slope factor that pushes a face back past a line pixel that lies beside its line. */
const YIELDING_FACTOR = 1

function turned(roof: Roof, degrees: number): Roof {
  const angle = THREE.MathUtils.degToRad(degrees)
  const turn = ({ x, y }: Point): Point => ({
    x: x * Math.cos(angle) - y * Math.sin(angle),
    y: x * Math.sin(angle) + y * Math.cos(angle),
  })
  return {
    ...roof,
    outline: roof.outline.map((edge) => ({ ...edge, start: turn(edge.start) })),
  }
}

const CASES = [
  { house: 'a house square to the plan', roof: TWO_MITERED_GUTTERS },
  { house: 'a turned house', roof: turned(TWO_MITERED_GUTTERS, 17) },
]

interface Lining {
  finish: string
  materialsOn: (ref: SurfaceRef) => MaterialProvider
  color: THREE.Color
}

const LININGS: Lining[] = [
  {
    finish: 'no finish',
    materialsOn: () => new NeutralMaterialProvider(),
    color: new THREE.Color(builtinGutterLiners.entries[HOUSE_GUTTER.liner]!.color),
  },
  ...FINISH_KINDS.map(({ name, on, color }) => ({
    finish: name,
    materialsOn: (ref: SurfaceRef) => new PhysicalMaterialProvider(on(ref)),
    color,
  })),
]

function worldVerticesOf(mesh: THREE.Mesh): THREE.Vector3[] {
  mesh.updateWorldMatrix(true, false)
  const position = mesh.geometry.getAttribute('position')
  return Array.from({ length: position.count }, (_, vertex) =>
    new THREE.Vector3().fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld),
  )
}

const isLevel = (mesh: THREE.Mesh): boolean =>
  worldVerticesOf(mesh).every(({ y }, _, all) => Math.abs(y - all[0]!.y) < SHARED_MM)

const isSameInPlan = (a: THREE.Vector3, b: THREE.Vector3): boolean =>
  Math.hypot(a.x - b.x, a.z - b.z) < SHARED_MM

/** The two corners that the floors share, which are the ends of the miter. */
function miterCornersOf([floor, other]: readonly THREE.Mesh[]): THREE.Vector3[] {
  const others = worldVerticesOf(other!)
  return worldVerticesOf(floor!)
    .filter((corner) => others.some((near) => corner.distanceTo(near) < SHARED_MM))
    .filter((corner, at, all) => all.findIndex((same) => isSameInPlan(corner, same)) === at)
}

const runsAlong = (line: LineEnds, corners: readonly THREE.Vector3[]): boolean =>
  corners.every((corner) =>
    line.some((end) => isSameInPlan(end, corner) && Math.abs(end.y - corner.y) < NEAR_MM),
  )

/** Whether the face gives way in the depth test to a line that lies in its plane. */
function yieldsDepth({ material }: THREE.Mesh): boolean {
  const { polygonOffset, polygonOffsetFactor, polygonOffsetUnits } = material as THREE.Material
  return polygonOffset && polygonOffsetFactor >= YIELDING_FACTOR && polygonOffsetUnits > 0
}

/**
 * A line in the plane of a face, on the face itself, ties with it in depth. Which of the two a pixel
 * then shows depends on rounding, so the line fades from some views.
 */
describe.each(CASES)('the miter line on the trough floors of $house', ({ roof }) => {
  const node = gutteredRoofNode(roof)

  describe.each(LININGS)('with $finish on the lining', ({ materialsOn, color }) => {
    const liningMeshes = (): THREE.Mesh[] =>
      meshesOf(buildRoofGutters(node, materialsOn(node.gutterSurface)))

    it('does not tie in depth with either floor that it lies on', () => {
      const floors = liningMeshes().filter(isLevel)
      const corners = miterCornersOf(floors)
      const miterLines = drawnLinesOf(node).filter((line) => runsAlong(line, corners))

      expect(floors).toHaveLength(2)
      expect(corners).toHaveLength(2)
      expect(miterLines.length).toBeGreaterThan(0)

      const tied = floors.flatMap((floor) => {
        const height = worldVerticesOf(floor)[0]!.y
        const standsClear = (line: LineEnds): boolean =>
          line.every((end) => end.y - height >= CLEAR_MM)
        return yieldsDepth(floor) ? [] : miterLines.filter((line) => !standsClear(line))
      })
      expect(tied.map(writtenLine)).toEqual([])
    })

    it('leaves the sides and ends of the trough unbiased in depth', () => {
      const uprights = liningMeshes().filter((mesh) => !isLevel(mesh))

      expect(uprights.length).toBeGreaterThan(0)
      for (const { material } of uprights) {
        expect((material as THREE.Material).polygonOffset).toBe(false)
      }
    })

    it('draws the floors, sides, and ends of the trough in one color', () => {
      const colors = liningMeshes().map(({ material }) =>
        (material as THREE.MeshStandardMaterial).color.getHex(),
      )

      expect(new Set(colors)).toEqual(new Set([color.getHex()]))
    })
  })
})
