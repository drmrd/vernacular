import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import type { Point, RoomRecord } from '../model/types'
import { anchorUnanchoredRecords, rebindRoomRecords } from './room-records-rebind'

const FAR_FROM_EVERY_ROOM: Point = { x: -50_000, y: -50_000 }
/** A bay that is deeper than the house, so the middle of the room with its bay lies in the bay. */
const DEEP_BAY = southBay({ depth: 9000, width: 6000, type: 'box', sideAngle: 90 })

const PARLOR: RoomRecord = {
  id: 'record-parlor',
  floorId: 'ground',
  name: 'Parlor',
  boundary: ['south', 'east', 'north', 'west'].map((wallId) => ({ wallId, side: 'positive' })),
}

function parlorAfter(update: typeof rebindRoomRecords, record: RoomRecord): RoomRecord | undefined {
  const project = { ...houseProject(houseFloor([DEEP_BAY])), roomRecords: [record] }
  return update(project, ['ground']).roomRecords?.[0]
}

describe('the anchor of a named room that reaches into a deep bay', () => {
  it('lies inside the drawn walls when the record had none', () => {
    expect(parlorAfter(anchorUnanchoredRecords, PARLOR)?.anchor?.y).toBeGreaterThan(0)
  })

  it('lies inside the drawn walls when the old one left the room', () => {
    const lost = { ...PARLOR, anchor: FAR_FROM_EVERY_ROOM }

    expect(parlorAfter(rebindRoomRecords, lost)?.anchor?.y).toBeGreaterThan(0)
  })
})
