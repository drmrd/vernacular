import { describe, expect, it } from 'vitest'
import * as THREE from 'three'

import type { ElementBuilder } from './element-builder'
import { createElementBuilderRegistry } from './element-builder-registry'

function builderOf(kind: string): ElementBuilder {
  return { kind, reconcile: () => ({ group: new THREE.Group(), retired: [], top: 0 }) }
}

describe('createElementBuilderRegistry', () => {
  it('keeps the builders in the order given', () => {
    const [wall, roof] = [builderOf('wall'), builderOf('roof')]

    expect(createElementBuilderRegistry([wall, roof]).builders).toEqual([wall, roof])
  })

  it('finds a builder by its kind', () => {
    const [wall, roof] = [builderOf('wall'), builderOf('roof')]

    expect(createElementBuilderRegistry([wall, roof]).builder('roof')).toBe(roof)
  })

  it('gives undefined for a kind with no builder', () => {
    expect(createElementBuilderRegistry([builderOf('wall')]).builder('porch')).toBeUndefined()
  })

  it('throws when a kind is registered twice', () => {
    expect(() => createElementBuilderRegistry([builderOf('wall'), builderOf('wall')])).toThrow(
      'Element builder "wall" is registered twice',
    )
  })
})
