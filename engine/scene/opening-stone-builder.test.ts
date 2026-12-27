import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { openingStoneBoxes, planToWorld, type Point } from '../../core'
import { BOTH_PARTS, PLAIN_SITE, WINDOW } from '../../core/scene/opening-stone-boxes-test-support'

import { worldBoxOf, expectSameBox } from './opening-motion-test-support'
import { buildOpeningStones, OPENING_STONE_PART_KEY } from './opening-stone-builder'
import { RecordingProvider } from './recording-provider-test-support'

const PLAIN_STONES = openingStoneBoxes(WINDOW, BOTH_PARTS, PLAIN_SITE)

function worldCorner(point: Point, height: number): THREE.Vector3 {
  const { x, y, z } = planToWorld(point, height)
  return new THREE.Vector3(x, y, z)
}

const boxBetween = (...corners: THREE.Vector3[]) => new THREE.Box3().setFromPoints(corners)

describe('buildOpeningStones', () => {
  it('builds one mesh for each stone, marked with its part, the sill first', () => {
    const meshes = buildOpeningStones(WINDOW, PLAIN_STONES, new RecordingProvider())

    expect(meshes.map((mesh) => mesh.userData[OPENING_STONE_PART_KEY])).toEqual(['sill', 'lintel'])
  })

  it('gives each stone the stone trim material', () => {
    const materials = new RecordingProvider()

    const meshes = buildOpeningStones(WINDOW, PLAIN_STONES, materials)

    expect(meshes).toHaveLength(2)
    for (const mesh of meshes) {
      expect([mesh.material].flat()[0]).toBe(materials.material('stoneTrim'))
    }
  })

  it('places the sill and the lintel in the world where their boxes are', () => {
    const [sill, lintel] = buildOpeningStones(WINDOW, PLAIN_STONES, new RecordingProvider())

    const sillBox = boxBetween(
      worldCorner({ x: 2450, y: -90 }, 765),
      worldCorner({ x: 3550, y: -50 }, 900),
    )
    const lintelBox = boxBetween(
      worldCorner({ x: 2400, y: -70 }, 2100),
      worldCorner({ x: 3600, y: -50 }, 2303),
    )
    expectSameBox(worldBoxOf(sill!), sillBox)
    expectSameBox(worldBoxOf(lintel!), lintelBox)
  })

  it('builds no mesh for no stones', () => {
    expect(buildOpeningStones(WINDOW, [], new RecordingProvider())).toEqual([])
  })
})
