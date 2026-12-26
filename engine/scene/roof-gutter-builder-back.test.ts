import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { hipRoofWithGutters, HOUSE_GUTTER } from '../../core/roof/roof-gutter-samples-test-support'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'

import { buildRoofGutters } from './roof-gutter-builder'
import { drawnLinesOf, SHARED_MM } from './roof-gutter-edge-lines-test-support'
import { gutteredRoofNode } from './roof-gutter-node-test-support'
import { meshesOf } from './wall-test-support'

const PLAN_DIGITS = 3
/** A normal this far toward plan south belongs to a face that looks south. */
const SOUTHWARD = 0.99

/**
 * The south eave of the sample house stands 400 out from the plate line, y = 0, and its back lining
 * looks south, into the trough. A trough never reaches past the plate line, so a gutter wider than
 * the overhang has its back on that line too.
 */
const CASES = [
  { gutter: 'a gutter as wide as the overhang', width: 400, backY: -1 },
  { gutter: 'a gutter wider than the overhang', width: 500, backY: -1 },
  { gutter: 'a gutter narrower than the overhang', width: 200, backY: -201 },
]

const southGutterNode = (width: number) =>
  gutteredRoofNode(hipRoofWithGutters({ south: { ...HOUSE_GUTTER, width } }))

function worldVerticesOf(mesh: THREE.Mesh): THREE.Vector3[] {
  mesh.updateWorldMatrix(true, false)
  const position = mesh.geometry.getAttribute('position')
  return Array.from({ length: position.count }, (_, vertex) =>
    new THREE.Vector3().fromBufferAttribute(position, vertex).applyMatrix4(mesh.matrixWorld),
  )
}

/** Whether the first triangle of the mesh looks toward plan south, which is world positive z. */
function looksSouth(mesh: THREE.Mesh): boolean {
  const vertices = worldVerticesOf(mesh)
  const index = mesh.geometry.getIndex()
  const [a, b, c] = [0, 1, 2].map((at) => vertices[index === null ? at : index.getX(at)]!)
  return new THREE.Triangle(a, b, c).getNormal(new THREE.Vector3()).z > SOUTHWARD
}

/** The plan y of a point of the scene, which runs along negative world z. */
const planY = ({ z }: THREE.Vector3): number => 0 - z

describe.each(CASES)('the back of the lining of $gutter', ({ width, backY }) => {
  const node = southGutterNode(width)

  it('stands 1 mm out from its line, inside the trough', () => {
    const backs = meshesOf(buildRoofGutters(node, new NeutralMaterialProvider())).filter(looksSouth)

    expect(backs).toHaveLength(1)
    for (const vertex of worldVerticesOf(backs[0]!)) {
      expect(planY(vertex)).toBeCloseTo(backY, PLAN_DIGITS)
    }
  })

  it('has its drawn top line on the lining', () => {
    const top = node.gutters.sides.find((side) => side.kind === 'back')!.top

    const topLines = drawnLinesOf(node).filter((line) =>
      line.every((end) => Math.abs(end.y - top) < SHARED_MM),
    )

    expect(topLines.length).toBeGreaterThan(0)
    for (const end of topLines.flat()) {
      expect(planY(end)).toBeCloseTo(backY, PLAN_DIGITS)
    }
  })
})
