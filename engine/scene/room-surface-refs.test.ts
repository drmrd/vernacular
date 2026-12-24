import * as THREE from 'three'
import { describe, expect, it } from 'vitest'

import { roomSurfaceRef, type Point } from '../../core'
import {
  DIVIDER_CENTER,
  NARROW_ROOM,
  WIDE_ROOM,
  stackAt,
} from '../../core/scene/room-cut-test-support'
import { pickScene } from './pick-scene'
import { meshesDrawing, roomWith } from './room-cut-test-support'
import { deep, sceneOf, shellOf } from './room-slab-band-test-support'
import { worldAt } from './wall-winding-test-support'

const EYE_MM = 1000
const UP = 1
const DOWN = -1
const DIVIDING_STACK = { width: 1400, depth: 1100 }
/** A plan point in each of the two pieces that the stack leaves. */
const IN_EACH_PIECE: Point[] = [
  { x: 557, y: 500 },
  { x: 557, y: 3000 },
]

const surfacesOf = (meshes: readonly THREE.Mesh[]) => meshes.map((mesh) => mesh.userData.surface)

function surfacePicked(root: THREE.Object3D, point: Point, direction: number) {
  const ray = new THREE.Raycaster(worldAt(point, EYE_MM), new THREE.Vector3(0, direction, 0))
  return pickScene(ray, root).surface
}

const plain = roomWith(WIDE_ROOM, [])

describe.each([
  ['with no record', plain],
  ['with a record', { ...plain, recordId: 'parlor' }],
])('the shell of a room %s', (_name, room) => {
  it('carries the floor of the room on the finished floor and the base cap, not on the band', () => {
    const group = shellOf(deep(room))
    const caps = [...meshesDrawing(group, 'top'), ...meshesDrawing(group, 'slabBase')]
    const band = meshesDrawing(group, 'exteriorFace')
    const floor = roomSurfaceRef('room-floor', room)

    expect(band.length).toBeGreaterThan(0)
    expect(surfacesOf(band)).toEqual(band.map(() => undefined))
    expect(caps.length).toBeGreaterThan(0)
    expect(surfacesOf(caps)).toEqual(caps.map(() => floor))
  })

  it('carries the ceiling of the room on the ceiling', () => {
    const ceilings = meshesDrawing(shellOf(room), 'base')

    expect(ceilings.length).toBeGreaterThan(0)
    expect(surfacesOf(ceilings)).toEqual(ceilings.map(() => roomSurfaceRef('room-ceiling', room)))
  })
})

describe('the shell of a room that a chimney stack divides', () => {
  const divided = roomWith(NARROW_ROOM, [stackAt(DIVIDER_CENTER, DIVIDING_STACK)])

  it.each([
    { surface: 'floor', kind: 'room-floor', direction: DOWN },
    { surface: 'ceiling', kind: 'room-ceiling', direction: UP },
  ] as const)('has one $surface on both of its pieces', ({ kind, direction }) => {
    const root = sceneOf(divided)

    const picked = IN_EACH_PIECE.map((point) => surfacePicked(root, point, direction))

    expect(surfacePicked(root, DIVIDER_CENTER, direction)).toBeNull()
    expect(picked).toEqual(IN_EACH_PIECE.map(() => roomSurfaceRef(kind, divided)))
  })
})
