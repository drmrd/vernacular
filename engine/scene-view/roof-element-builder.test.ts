import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { ROOF_KIND_ID, type SurfaceRef } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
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
