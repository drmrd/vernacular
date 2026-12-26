import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import {
  colorFromHex,
  ROOF_KIND_ID,
  solidTreatment,
  surfaceKey,
  type RoofSceneNode,
  type SurfaceRef,
} from '../../core'
import { HOUSE_GUTTER } from '../../core/roof/roof-gutter-samples-test-support'
import type { MaterialProvider } from '../materials/material-provider'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { gutteredHipRoofNode } from '../scene/roof-gutter-node-test-support'
import { meshesOf } from '../scene/opening-motion-test-support'
import { sampleGableRoofNode, sampleHipRoofNode } from '../scene/roof-node-test-support'
import { surfaceTableOf } from '../scene/wall-surface-table'

import { floorContext, onlyObject } from './element-builder-test-support'
import { roofBuilder } from './roof-element-builder'

const HIGHEST_POINT = 4200
const GABLE_PIECES_ON_THE_SAMPLE = 4

describe('roofBuilder', () => {
  it('has the roof kind', () => {
    expect(roofBuilder.kind).toBe(ROOF_KIND_ID)
  })

  it('builds an object holding a mesh for each plane of the roof, marked as the roof element', () => {
    const node = sampleHipRoofNode()
    const context = floorContext(new NeutralMaterialProvider())

    const object = onlyObject(roofBuilder.reconcile([node], context, undefined))

    expect(object.userData.element).toEqual({ kind: 'roof', id: 'roof-sample' })
    const surfaces = meshesOf(object)
      .map((mesh) => mesh.userData.surface as SurfaceRef | undefined)
      .filter((surface) => surface?.kind === 'roof-plane')
    expect(surfaces).toEqual(node.planes.map((plane) => plane.surface))
  })

  it('holds the planes, the gable walls, and the trim of a gable roof in its object', () => {
    const node = sampleGableRoofNode()
    const context = floorContext(new NeutralMaterialProvider())

    const object = onlyObject(roofBuilder.reconcile([node], context, undefined))

    const meshes = meshesOf(object)
    const planeSurfaces = node.planes.map((plane) => plane.surface)
    const surfaceOf = (mesh: THREE.Mesh): SurfaceRef | undefined =>
      mesh.userData.surface as SurfaceRef | undefined
    expect(meshes.filter((mesh) => planeSurfaces.includes(surfaceOf(mesh)!))).toHaveLength(
      node.planes.length,
    )
    expect(meshes.filter((mesh) => surfaceTableOf(mesh) !== undefined)).toHaveLength(
      GABLE_PIECES_ON_THE_SAMPLE,
    )
    expect(meshes.filter((mesh) => surfaceOf(mesh) === node.trimSurface)).toHaveLength(
      node.soffits.length + node.fascias.length + node.eaveEnds.length,
    )
  })

  it('keeps the object of the same node object', () => {
    const node = sampleHipRoofNode()
    const context = floorContext(new NeutralMaterialProvider())
    const previous = roofBuilder.reconcile([node], context, undefined)

    const next = roofBuilder.reconcile([node], context, previous)

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('rebuilds the object of a new node object and retires the old one', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const previous = roofBuilder.reconcile([sampleHipRoofNode()], context, undefined)

    const next = roofBuilder.reconcile([sampleHipRoofNode()], context, previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
  })

  it('reports the highest point of the roof as its top', () => {
    const context = floorContext(new NeutralMaterialProvider())

    const build = roofBuilder.reconcile([sampleHipRoofNode()], context, undefined)

    expect(build.top).toBe(HIGHEST_POINT)
  })

  it('reports nothing of the roof rising above the building once its cover is detached', () => {
    const context = floorContext(new NeutralMaterialProvider())

    const build = roofBuilder.reconcile([sampleHipRoofNode()], context, undefined)

    expect(build.uncoveredTop).toBe(0)
  })
})

const LINING_PAINT_HEX = '#2f6f4f'

/** A new node on each call, so that the builder sees a node it has not built. */
const gutteredNode = (): RoofSceneNode =>
  gutteredHipRoofNode({
    south: { ...HOUSE_GUTTER, liner: 'copper' },
    east: { ...HOUSE_GUTTER, liner: 'epdm' },
  })

function builtMeshes(
  node: RoofSceneNode,
  materials: MaterialProvider = new NeutralMaterialProvider(),
) {
  return meshesOf(onlyObject(roofBuilder.reconcile([node], floorContext(materials), undefined)))
}

function kindOf(mesh: THREE.Mesh): SurfaceRef['kind'] | undefined {
  return (mesh.userData.surface as SurfaceRef | undefined)?.kind
}

const liningOf = (meshes: readonly THREE.Mesh[]) =>
  meshes.filter((mesh) => kindOf(mesh) === 'roof-gutter')

describe('roofBuilder with box gutters', () => {
  it('adds one lining mesh for each gutter part, and none for a roof without gutters', () => {
    const node = gutteredNode()
    const { floors, sides, ends } = node.gutters
    const partCount = floors.length + sides.length + ends.length
    const bare = { ...node, gutters: { floors: [], sides: [], ends: [] }, gutterLiners: {} }

    const meshes = builtMeshes(node)

    expect(partCount).toBeGreaterThan(0)
    expect(liningOf(meshes)).toHaveLength(partCount)
    expect(liningOf(builtMeshes(bare))).toEqual([])
    expect(meshes).toHaveLength(builtMeshes(bare).length + partCount)
  })

  it('draws the floors in one material and the rest in another, all in the saved color', () => {
    const node = gutteredNode()
    expect(liningOf(builtMeshes(node)).length).toBeGreaterThan(0)
    const treatment = solidTreatment(colorFromHex(LINING_PAINT_HEX), 'matte')
    const paint = { [surfaceKey(node.gutterSurface)]: treatment }
    const provider = new PhysicalMaterialProvider({ paint })

    const meshes = builtMeshes(gutteredNode(), provider)

    // Two liners are on this roof: a finished lining does not split by liner.
    const linings = [...new Set(liningOf(meshes).map((mesh) => mesh.material))]
    expect(linings).toHaveLength(2)
    for (const lining of linings) {
      expect((lining as THREE.MeshStandardMaterial).color.getHex()).toBe(
        new THREE.Color(LINING_PAINT_HEX).getHex(),
      )
    }
    const trim = meshes.filter((mesh) => kindOf(mesh) === 'roof-trim')
    expect(trim.length).toBeGreaterThan(0)
    for (const mesh of trim) {
      expect(mesh.material).toBe(provider.material('trim', node.trimSurface))
      expect(linings).not.toContain(mesh.material)
    }
  })
})
