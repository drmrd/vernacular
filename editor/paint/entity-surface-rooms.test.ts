import { describe, expect, it } from 'vitest'
import { roomSurfaceRef, type RoomSceneNode, type SurfaceRef } from '../../core'
import { sceneNode } from '../../core/scene/scene-node-test-support'
import { isSurfaceOfSelection, paintTargetForSelection } from './entity-surface'
import { sceneOfRooms } from './entity-surface-test-support'

function roomOn(floorId: string, id: string, recordId?: string): RoomSceneNode {
  return sceneNode<RoomSceneNode>({
    id,
    kind: 'room',
    floorId,
    polygon: [],
    clearPolygon: [],
    area: 0,
    ...(recordId === undefined ? {} : { recordId }),
  })
}

const roomA = roomOn('g', 'room:faces:a')
const roomB = roomOn('g', 'room:record:b', 'b')
const roomU = roomOn('u', 'room:faces:u')
const rooms = [roomA, roomB, roomU]
const scene = sceneOfRooms(rooms)
const SELECTED_B = new Set([roomB.id])

const floorOfG: SurfaceRef = { kind: 'floor', floorId: 'g' }
const ceilingOfG: SurfaceRef = { kind: 'ceiling', floorId: 'g' }
const floorOfU: SurfaceRef = { kind: 'floor', floorId: 'u' }
const ceilingOfU: SurfaceRef = { kind: 'ceiling', floorId: 'u' }
const goneRoom = { id: 'room:faces:gone', floorId: 'g' }

describe('the paint target when a room is selected', () => {
  it.each<[string, SurfaceRef | null]>([
    ['no surface', null],
    ['a wall face', { kind: 'wall-face', wallId: 'w1', side: 'left' }],
    ['the floor of its story', floorOfG],
    ['the floor of another room', roomSurfaceRef('room-floor', roomA)],
    ['the floor of a room that is gone', roomSurfaceRef('room-floor', goneRoom)],
    ['the ceiling of another story', ceilingOfU],
    ['the ceiling of a room on another story', roomSurfaceRef('room-ceiling', roomU)],
  ])("is the room's own floor when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-floor', roomB) })
  })

  it.each<[string, SurfaceRef]>([
    ['the ceiling of its story', ceilingOfG],
    ['the ceiling of another room of its story', roomSurfaceRef('room-ceiling', roomA)],
    ['the ceiling of a room of its story that is gone', roomSurfaceRef('room-ceiling', goneRoom)],
  ])("is the room's own ceiling when the active surface is %s", (_, active) => {
    const change = paintTargetForSelection(SELECTED_B, active, scene)

    expect(change).toEqual({ kind: 'select', surface: roomSurfaceRef('room-ceiling', roomB) })
  })

  it.each(['room-floor', 'room-ceiling'] as const)(
    'stays on the %s of the selected room when that is the active surface',
    (kind) => {
      const change = paintTargetForSelection(SELECTED_B, roomSurfaceRef(kind, roomB), scene)

      expect(change).toEqual({ kind: 'keep' })
    },
  )
})

describe('the surfaces of a selected room', () => {
  const graph = { walls: [], rooms }

  it.each<[string, SurfaceRef]>([
    ['its own floor', roomSurfaceRef('room-floor', roomB)],
    ['its own ceiling', roomSurfaceRef('room-ceiling', roomB)],
    ['the floor of its story', floorOfG],
    ['the ceiling of its story', ceilingOfG],
  ])('include %s', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(true)
  })

  it.each<[string, SurfaceRef]>([
    ['the floor of another room of its story', roomSurfaceRef('room-floor', roomA)],
    ['the floor of a room on another story', roomSurfaceRef('room-floor', roomU)],
    ['the floor of another story', floorOfU],
    ['the ceiling of another story', ceilingOfU],
  ])('leave out %s', (_, surface) => {
    expect(isSurfaceOfSelection(surface, SELECTED_B, graph)).toBe(false)
  })
})
