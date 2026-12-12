import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { ROOF_KIND_ID, type SurfaceRef } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { sampleHipRoofNode } from '../scene/roof-node-test-support'

import { floorContext, onlyObject } from './element-builder-test-support'
import { roofBuilder } from './roof-element-builder'

const HIGHEST_POINT = 4200

describe('roofBuilder', () => {
  it('has the roof kind', () => {
    expect(roofBuilder.kind).toBe(ROOF_KIND_ID)
  })

  it('builds an object holding a mesh for each plane of the roof, marked as the roof element', () => {
    const node = sampleHipRoofNode()
    const context = floorContext(new NeutralMaterialProvider())

    const object = onlyObject(roofBuilder.reconcile([node], context, undefined))

    expect(object.userData.element).toEqual({ kind: 'roof', id: 'roof-sample' })
    const surfaces: SurfaceRef[] = []
    object.traverse((child) => {
      if (child instanceof THREE.Mesh) surfaces.push(child.userData.surface as SurfaceRef)
    })
    expect(surfaces).toEqual(node.planes.map((plane) => plane.surface))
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
})
