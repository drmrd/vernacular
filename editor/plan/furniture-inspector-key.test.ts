import { describe, it, expect } from 'vitest'
import { buildFurniture } from './furniture-inspector-test-support'
import { furnitureInspectorKey } from './furniture-inspector-key'

describe('furnitureInspectorKey', () => {
  it('stays the same when only the elevation changes', () => {
    expect(furnitureInspectorKey(buildFurniture({ elevationZ: 0 }))).toBe(
      furnitureInspectorKey(buildFurniture({ elevationZ: 900 })),
    )
  })

  it('stays the same when only the height changes', () => {
    expect(furnitureInspectorKey(buildFurniture({ height: 750 }))).toBe(
      furnitureInspectorKey(buildFurniture({ height: 900 })),
    )
  })

  it('stays the same when only the fit changes', () => {
    expect(furnitureInspectorKey(buildFurniture({ fit: 'contain' }))).toBe(
      furnitureInspectorKey(buildFurniture({ fit: 'stretch' })),
    )
  })

  it('stays the same when only the footprint changes', () => {
    expect(furnitureInspectorKey(buildFurniture({ footprint: { width: 500, depth: 500 } }))).toBe(
      furnitureInspectorKey(buildFurniture({ footprint: { width: 700, depth: 600 } })),
    )
  })

  it('differs between two pieces with equal values', () => {
    expect(furnitureInspectorKey(buildFurniture({ id: 'a' }))).not.toBe(
      furnitureInspectorKey(buildFurniture({ id: 'b' })),
    )
  })

  it.each([
    ['rotation', { rotation: 90 }],
    ['name', { name: 'Armchair' }],
  ])('changes when the %s changes', (_field, change) => {
    expect(furnitureInspectorKey(buildFurniture())).not.toBe(
      furnitureInspectorKey(buildFurniture(change)),
    )
  })
})
