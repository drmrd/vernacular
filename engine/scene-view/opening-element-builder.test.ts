import { describe, expect, it } from 'vitest'

import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { buildOpeningFill } from '../scene/opening-fill-builder'
import { doorNode, floorContext, onlyObject, structureOf } from './element-builder-test-support'
import { openingBuilder } from './opening-element-builder'

describe('openingBuilder', () => {
  it('has the opening kind', () => {
    expect(openingBuilder.kind).toBe('opening')
  })

  it('builds the object buildOpeningFill gives for the opening', () => {
    const materials = new NeutralMaterialProvider()

    const build = openingBuilder.reconcile([doorNode()], floorContext(materials), undefined)

    const expected = structureOf(buildOpeningFill(doorNode(), materials))
    expect(structureOf(onlyObject(build))).toEqual(expected)
    expect(expected.length).toBeGreaterThan(1)
  })

  it('keeps the object of the same opening node', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const door = doorNode()
    const previous = openingBuilder.reconcile([door], context, undefined)

    const next = openingBuilder.reconcile([door], context, previous)

    expect(onlyObject(next)).toBe(onlyObject(previous))
    expect(next.retired).toEqual([])
  })

  it('rebuilds the object of a new opening node object and retires the old one', () => {
    const context = floorContext(new NeutralMaterialProvider())
    const previous = openingBuilder.reconcile([doorNode()], context, undefined)

    const next = openingBuilder.reconcile([doorNode()], context, previous)

    expect(onlyObject(next)).not.toBe(onlyObject(previous))
    expect(next.retired).toEqual([onlyObject(previous)])
  })

  it('has a top of 0', () => {
    const context = floorContext(new NeutralMaterialProvider())

    expect(openingBuilder.reconcile([doorNode()], context, undefined).top).toBe(0)
  })
})
