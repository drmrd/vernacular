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

  it('stays the same when only the rotation changes, so the angle field keeps its focus', () => {
    expect(furnitureInspectorKey(buildFurniture({ rotation: 0 }))).toBe(
      furnitureInspectorKey(buildFurniture({ rotation: 90 })),
    )
  })

  it('changes when the name changes', () => {
    expect(furnitureInspectorKey(buildFurniture())).not.toBe(
      furnitureInspectorKey(buildFurniture({ name: 'Armchair' })),
    )
  })
})
