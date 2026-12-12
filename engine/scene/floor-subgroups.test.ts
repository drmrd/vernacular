import * as THREE from 'three'
import { describe, it, expect } from 'vitest'

import type { SceneNode } from '../../core'

import { assembleFloorRoot } from './floor-subgroups'

const FLOOR_ELEVATION = 2700

describe('assembleFloorRoot', () => {
  it('wraps the sub-groups in a floor group positioned at the floor elevation and carrying its entity id', () => {
    const floorNode: SceneNode = {
      id: 'floor:g',
      kind: 'floor',
      name: 'Ground',
      elevation: FLOOR_ELEVATION,
    }
    const first = new THREE.Group()
    const second = new THREE.Group()

    const root = assembleFloorRoot(floorNode, [first, second])

    expect(root).toBeInstanceOf(THREE.Group)
    expect(root.children).toHaveLength(1)

    const floorGroup = root.children[0]
    expect(floorGroup).toBeDefined()
    if (floorGroup === undefined) return

    expect(floorGroup.position.y).toBe(FLOOR_ELEVATION)
    expect(floorGroup.userData.entityId).toBe('floor:g')
    expect(floorGroup.children).toContain(first)
    expect(floorGroup.children).toContain(second)
  })
})
