import { describe, expect, it } from 'vitest'
import { houseFloor, houseWall, houseWalls, southBay } from '../bay/bay-house-test-support'
import type { Floor, RoomRecord, Wall } from '../model/types'
import { createPlanGeometryDeriver, deriveFloorPlanGeometry } from './floor-plan-geometry'

/** A record as the migration of a version 18 file writes it: wall ids, no side, and no anchor. */
function migratedRecord(id: string, wallIds: readonly string[]): RoomRecord {
  return { id, floorId: 'ground', boundary: wallIds.map((wallId) => ({ wallId })) }
}

const HOUSE_RECORD = migratedRecord('house', ['east', 'north', 'south', 'west'])

function boundRecords(floor: Floor, records: readonly RoomRecord[]) {
  const { rooms, setAside } = deriveFloorPlanGeometry(floor, { records })
  const byRecord = new Map(rooms.map((room) => [room.recordId, room]))
  return { byRecord, rooms, unbound: setAside.unboundRecordIds }
}

describe('a room record from a migrated file on a floor with a bay', () => {
  it('keeps its room after the room grows into a bay', () => {
    const { byRecord, unbound } = boundRecords(houseFloor([southBay()]), [HOUSE_RECORD])

    expect(unbound).toEqual([])
    expect(byRecord.get('house')?.id).toBe('room:record:house')
    expect(byRecord.get('house')?.polygon).toHaveLength(8)
  })

  it('keeps its room with two bays on two walls', () => {
    const bays = [southBay(), southBay({ id: 'bay-2', hostWallId: 'east', position: 3000 })]

    const { byRecord, unbound } = boundRecords(houseFloor(bays), [HOUSE_RECORD])

    expect(unbound).toEqual([])
    expect(byRecord.get('house')?.polygon).toHaveLength(12)
  })

  it('keeps each of two rooms when a bay of one stands in the other', () => {
    const terraceWalls: Wall[] = [
      houseWall('terrace-west', { x: 0, y: 0 }, { x: 0, y: -4000 }),
      houseWall('terrace-south', { x: 0, y: -4000 }, { x: 8000, y: -4000 }),
      houseWall('terrace-east', { x: 8000, y: -4000 }, { x: 8000, y: 0 }),
    ]
    const floor = houseFloor([southBay()], { walls: [...houseWalls(), ...terraceWalls] })
    const terrace = migratedRecord('terrace', [
      'south',
      'terrace-east',
      'terrace-south',
      'terrace-west',
    ])

    const { byRecord, unbound } = boundRecords(floor, [HOUSE_RECORD, terrace])

    expect(unbound).toEqual([])
    expect(byRecord.get('house')?.wallIds).toContain('north')
    expect(byRecord.get('terrace')?.wallIds).toContain('terrace-south')
    expect(byRecord.get('terrace')?.polygon).toHaveLength(8)
  })

  it('stays unbound when it names a wall that the room does not have', () => {
    const floor = houseFloor([southBay()])
    const stray = migratedRecord('stray', ['east', 'gone', 'north', 'south', 'west'])

    const { rooms, unbound } = boundRecords(floor, [stray])

    expect(rooms[0]?.polygon).toHaveLength(8)
    expect(unbound).toEqual(['stray'])
  })
})

describe('the bays that the plan geometry sets aside', () => {
  it('names a bay that does not fit on its wall', () => {
    const tooWide = southBay({ id: 'too-wide', width: 7800 })

    const { setAside, rooms } = deriveFloorPlanGeometry(houseFloor([tooWide]))

    expect(setAside.bayIds).toEqual(['too-wide'])
    expect(rooms[0]?.polygon).toHaveLength(4)
  })

  it('names no bay when every bay fits', () => {
    const { setAside, rooms } = deriveFloorPlanGeometry(houseFloor([southBay()]))

    expect(setAside.bayIds ?? []).toEqual([])
    expect(rooms[0]?.polygon).toHaveLength(8)
  })
})

describe('the bays that a kept deriver sets aside', () => {
  it('lists the bay that does not fit, and follows a change of the bays', () => {
    const derive = createPlanGeometryDeriver()
    const tooWide = southBay({ id: 'too-wide', width: 7800 })

    expect(derive(houseFloor([tooWide])).setAside.bayIds).toEqual(['too-wide'])
    expect(derive(houseFloor([southBay()])).setAside.bayIds ?? []).toEqual([])
    expect(derive(houseFloor([tooWide, southBay()])).setAside.bayIds).toEqual(['too-wide'])
  })
})
