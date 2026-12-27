import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { colorFromHex, gutterLinerFor, solidTreatment, surfaceKey, type Project } from '../../core'
import type { Porch } from '../../core/model/porch'
import {
  PORCH_GUTTER,
  withPorchGutters,
  withStoredValues,
} from '../../core/porch/porch-gutter-samples-test-support'
import { samplePorch } from '../../core/porch/porch-samples-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'

import { buildPorchCover } from './porch-cover-builder'
import { planVerticesOf, porchNodeOf } from './porch-node-test-support'
import { meshesOf } from './wall-test-support'

const ROOF_FINISH_HEX = '#7a3b2e'
/** Plan coordinates are compared at a tenth of a millimeter. */
const PER_MM = 10

/**
 * The sample porch is 6000 by 2400 mm with the house wall on y = 2400, and its eaves overhang by
 * 300. Each trough is 150 wide, so its front stands on the eave line and its back 150 inside it.
 */
const hippedPorch = (): Porch =>
  withPorchGutters(samplePorch(), {
    south: PORCH_GUTTER,
    east: PORCH_GUTTER,
    west: PORCH_GUTTER,
  })

/** The same porch with a gable at each end and one trough, which ends at the two rakes. */
const gabledPorch = (): Porch =>
  withPorchGutters(withStoredValues(samplePorch(), ['east', 'west'], { roofEdge: 'gable' }), {
    south: PORCH_GUTTER,
  })

const liningMeshesOf = (
  porch: Porch,
  materials: MaterialProvider = new NeutralMaterialProvider(),
  paint?: Project['paint'],
): THREE.Mesh[] =>
  meshesOf(buildPorchCover(porchNodeOf(porch), materials, paint)).filter(
    (mesh) => (mesh.userData.surface as { kind: string } | undefined)?.kind === 'porch-gutter',
  )

/** Where on the axis each upright lining face that is square to it stands, in rising order. */
function facesSquareTo(axis: 'x' | 'y', porch: Porch): number[] {
  return liningMeshesOf(porch)
    .map(
      (mesh) => new Set(planVerticesOf(mesh).map((at) => Math.round(at[axis] * PER_MM) / PER_MM)),
    )
    .filter((places) => places.size === 1)
    .flatMap((places) => [...places])
    .sort((a, b) => a - b)
}

describe('the lining of the box gutters of a porch', () => {
  it('ends 1 mm inside each trough at the house wall, and stands 1 mm in from its front and back', () => {
    const porch = hippedPorch()

    expect(facesSquareTo('y', porch)).toEqual([-299, -151, 2399, 2399])
    expect(facesSquareTo('x', porch)).toEqual([-299, -151, 6151, 6299])
  })

  it('ends 1 mm inside the trough at each rake of a porch with gables', () => {
    const porch = gabledPorch()

    expect(facesSquareTo('x', porch)).toEqual([-299, 6299])
    expect(facesSquareTo('y', porch)).toEqual([-299, -151])
  })

  it('keeps the color of its liner when the whole roof of the porch has a finish', () => {
    const porch = hippedPorch()
    const wholeRoof = surfaceKey({ kind: 'porch-roof', porchId: porch.id })
    const paint = { [wholeRoof]: solidTreatment(colorFromHex(ROOF_FINISH_HEX), 'matte') }

    const meshes = liningMeshesOf(porch, new PhysicalMaterialProvider({ paint }), paint)

    expect(meshes.length).toBeGreaterThan(0)
    const linerColor = new THREE.Color(gutterLinerFor(PORCH_GUTTER.liner).color).getHex()
    for (const mesh of meshes) {
      expect((mesh.material as THREE.MeshStandardMaterial).color.getHex()).toBe(linerColor)
    }
  })
})
