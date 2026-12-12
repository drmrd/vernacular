import { describe, expect, it } from 'vitest'

import { CHIMNEY_KIND_ID, chimneySelectionId } from '../../core'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { sampleChimneyNode } from '../scene/chimney-node-test-support'
import { meshesOf } from '../scene/opening-motion-test-support'

import { chimneyBuilder } from './chimney-element-builder'
import { floorContext, onlyObject } from './element-builder-test-support'

const TALLER_TOP = 4500
const SHORTER_TOP = 3000

describe('chimneyBuilder', () => {
  it('has the chimney kind', () => {
    expect(chimneyBuilder.kind).toBe(CHIMNEY_KIND_ID)
  })

  it('builds an object of meshes marked as the stack, selected by the whole stack', () => {
    const node = sampleChimneyNode()
    const context = floorContext(new NeutralMaterialProvider())

    const object = onlyObject(chimneyBuilder.reconcile([node], context, undefined))

    expect(object.userData.element).toEqual(node.element)
    expect(object.userData.entityId).toBe(chimneySelectionId(node.chimneyId))
    expect(meshesOf(object).length).toBeGreaterThan(0)
  })

  it('keeps the object of the same node object', () => {
    const node = sampleChimneyNode()
    const context = floorContext(new NeutralMaterialProvider())
    const previous = chimneyBuilder.reconcile([node], context, undefined)

    const next = chimneyBuilder.reconcile([node], context, previous)

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('reports the largest top of the segments on the floor as its top', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const lower = sampleChimneyNode({ top: SHORTER_TOP })
    const higher = sampleChimneyNode({
      id: 'chimney:other:f1',
      chimneyId: 'other',
      element: { kind: 'chimney', id: 'other' },
      top: TALLER_TOP,
    })

    const build = chimneyBuilder.reconcile([lower, higher], context, undefined)

    expect(build.top).toBe(TALLER_TOP)
  })
})
