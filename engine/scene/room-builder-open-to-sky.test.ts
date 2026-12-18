import { describe, it, expect } from 'vitest'
import * as THREE from 'three'
import { buildRoomShell } from './room-builder'
import { NeutralMaterialProvider } from '../materials/neutral-material-provider'
import type { RoomSceneNode } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'

const ROOM_WIDTH = 4000
const ROOM_DEPTH = 3000
const CEILING_HEIGHT = 2600
const CEILING_TOLERANCE = 1

const RECTANGLE = [
  { x: 0, y: 0 },
  { x: ROOM_WIDTH, y: 0 },
  { x: ROOM_WIDTH, y: ROOM_DEPTH },
  { x: 0, y: ROOM_DEPTH },
]

function roomWith(overrides: Partial<RoomSceneNode>): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id: 'room:r1',
    kind: 'room',
    floorId: 'g',
    polygon: RECTANGLE,
    clearPolygon: RECTANGLE,
    area: ROOM_WIDTH * ROOM_DEPTH,
    ceilingHeight: CEILING_HEIGHT,
    ...overrides,
  })
}

// The ceiling is the only surface lifted up to the ceiling height.
function hasCeiling(node: RoomSceneNode): boolean {
  let found = false
  buildRoomShell(node, new NeutralMaterialProvider()).traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return
    const box = new THREE.Box3().setFromObject(object)
    if (Math.abs(box.min.y - CEILING_HEIGHT) < CEILING_TOLERANCE) found = true
  })
  return found
}

describe('buildRoomShell open to the sky', () => {
  it('builds no ceiling for a room open to the sky while the same room without the flag keeps one', () => {
    expect(hasCeiling(roomWith({}))).toBe(true)
    expect(hasCeiling(roomWith({ openToSky: true }))).toBe(false)
  })
})
