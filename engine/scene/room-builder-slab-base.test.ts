import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { colorFromHex, solidTreatment, surfaceKey } from '../../core'
import type { RoomSceneNode } from '../../core'
import { WIDE_ROOM, WIDE_ROOM_CENTER, stackAt } from '../../core/scene/room-cut-test-support'
import { PhysicalMaterialProvider } from '../materials/physical-material-provider'
import { slabTopDepthBiasParameters } from '../materials/role-appearance'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import { readNormals, readPositions } from '../testing'
import { buildRoomShell } from './room-builder'
import { floorMeshesOf, roomWith } from './room-cut-test-support'
import { SIDE_FACE_INSET_MM, slabSideFaces } from './room-side-face-test-support'

const PRECISION = 3
const DOWNWARD = -0.5

/** The heights of the vertices of the slab that face down, whatever role draws them. */
function baseHeights(room: RoomSceneNode): number[] {
  const group = buildRoomShell(room, new NeutralMaterialProvider())
  return floorMeshesOf(group).flatMap((mesh) => {
    const geometry = mesh.geometry as THREE.BufferGeometry
    const normals = readNormals(geometry)
    return readPositions(geometry)
      .filter((_position, index) => normals[index]!.y < DOWNWARD)
      .map((position) => position.y)
  })
}

/** The base lies the inset over the full depth, and every side face still reaches the full depth. */
function expectLiftedBase(room: RoomSceneNode, depth: number): void {
  const heights = baseHeights(room)
  expect(heights.length).toBeGreaterThan(0)
  for (const height of heights) expect(height).toBeCloseTo(SIDE_FACE_INSET_MM - depth, PRECISION)
  const sides = slabSideFaces(room)
  expect(sides.length).toBeGreaterThan(0)
  for (const side of sides) expect(side.bottom).toBeCloseTo(-depth, PRECISION)
}

describe('the base cap of a floor slab', () => {
  const room = roomWith(WIDE_ROOM, [])

  it.each([
    ['over a deep floor structure', { ...room, slabThickness: 562 }, 562],
    ['over a shallow floor structure', { ...room, slabThickness: 200 }, 200],
    ['with no floor below', room, 250],
    [
      'that a chimney stack cuts',
      { ...roomWith(WIDE_ROOM, [stackAt(WIDE_ROOM_CENTER)]), slabThickness: 562 },
      562,
    ],
  ])('lies the inset above the foot of the sides in a room %s', (_case, built, depth) => {
    expectLiftedBase(built, depth)
  })

  it('has its own depth rung in a room with a painted floor, apart from the top', () => {
    const ref = { kind: 'floor', floorId: room.floorId } as const
    const paint = { [surfaceKey(ref)]: solidTreatment(colorFromHex('#aa5500'), 'matte') }

    const group = buildRoomShell(room, new PhysicalMaterialProvider({ paint }))

    const materials = floorMeshesOf(group).flatMap((mesh) => mesh.material as THREE.Material[])
    const slabBase = materials.find((material) => material.name === 'slabBase')
    const top = materials.find((material) => material.name === 'top')
    expect(slabBase?.polygonOffset).toBe(true)
    expect(slabBase?.polygonOffsetFactor).toBeGreaterThan(0)
    expect(top?.polygonOffsetFactor).toBe(slabTopDepthBiasParameters().polygonOffsetFactor)
  })
})
