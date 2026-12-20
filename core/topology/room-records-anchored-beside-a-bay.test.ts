import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import type { RoomRecord } from '../model/types'
import { anchorUnanchoredRecords } from './room-records-rebind'

const PARLOR: RoomRecord = {
  id: 'record-parlor',
  floorId: 'ground',
  name: 'Parlor',
  boundary: ['south', 'east', 'north', 'west'].map((wallId) => ({ wallId, side: 'positive' })),
}

describe('a record with no anchor, bound to a room that opens into a bay', () => {
  it('gets an anchor in the room and names the drawn walls of the room, not the facets of the bay', () => {
    const project = { ...houseProject(houseFloor([southBay()])), roomRecords: [PARLOR] }

    const [bound] = anchorUnanchoredRecords(project, ['ground']).roomRecords ?? []

    expect(bound?.anchor).toBeDefined()
    expect(bound?.boundary.map(({ wallId }) => wallId).sort()).toEqual([
      'east',
      'north',
      'south',
      'west',
    ])
  })
})
