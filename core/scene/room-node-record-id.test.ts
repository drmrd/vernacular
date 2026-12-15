import { describe, expect, it } from 'vitest'
import { elementKey } from '../elements/element-ref'
import type { Floor, RoomRecord } from '../model/types'
import { deriveFloorPlanGeometry } from '../topology/floor-plan-geometry'
import { roomKey } from '../topology/rooms'
import { brickSquareWalls, floorOf } from '../topology/plan-geometry-test-support'
import { roomNodesFromPlanGeometry } from './scene-graph'

const RECORD_ID = 'r1'

function recordOfFirstRoom(floor: Floor): RoomRecord {
  const [room] = deriveFloorPlanGeometry(floor).rooms
  return { id: RECORD_ID, boundary: room!.faces, floorId: floor.id }
}

describe('the room scene node of a room bound to a record', () => {
  const floor = floorOf(brickSquareWalls())
  const geometry = deriveFloorPlanGeometry(floor, { records: [recordOfFirstRoom(floor)] })
  const [node] = roomNodesFromPlanGeometry(floor, geometry, undefined)

  it('carries the record id in its node id, element and record id', () => {
    expect(node).toMatchObject({
      id: 'room:record:r1',
      recordId: RECORD_ID,
      element: { kind: 'room', id: 'record:r1' },
    })
  })

  it('keeps the element key equal to the node id', () => {
    expect(elementKey(node!.element)).toBe(node!.id)
  })
})

describe('the room scene node of a named room bound to a record', () => {
  it('keeps the record id and takes the name of the override', () => {
    const floor = floorOf(brickSquareWalls())
    const geometry = deriveFloorPlanGeometry(floor, { records: [recordOfFirstRoom(floor)] })
    const overrides = { [roomKey(geometry.rooms[0]!)]: { name: 'Parlor' } }

    const [node] = roomNodesFromPlanGeometry(floor, geometry, overrides)

    expect(node).toMatchObject({ id: 'room:record:r1', recordId: RECORD_ID, name: 'Parlor' })
  })
})

describe('the room scene node of a room without a record', () => {
  it('has no record id property', () => {
    const floor = floorOf(brickSquareWalls())

    const [node] = roomNodesFromPlanGeometry(floor, deriveFloorPlanGeometry(floor), undefined)

    expect(node).not.toHaveProperty('recordId')
  })
})
