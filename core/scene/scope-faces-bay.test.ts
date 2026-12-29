import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import type { FinishRegionScope } from '../model/finish-regions'
import type { Floor, Wall } from '../model/types'
import { inputOf } from './finish-region-covers-test-support'
import { roomRecord } from './outdoor-faces-test-support'
import { BETWEEN_ITS_ENDS, faceLines, turned } from './scope-faces-test-support'

const HOUSE_ROOM: FinishRegionScope = { kind: 'room', roomRecordId: 'house-room' }
const FACET_0 = 'bay:bay-1:facet:0 left'
const FACET_1 = 'bay:bay-1:facet:1 left'
const FACET_2 = 'bay:bay-1:facet:2 left'
/** The facets on the right of the host wall, which counts them from the other end. */
const RIGHT_FACET_0 = 'bay:bay-1:facet:0 right'
const RIGHT_FACET_1 = 'bay:bay-1:facet:1 right'
const RIGHT_FACET_2 = 'bay:bay-1:facet:2 right'
/** Walls across the house that meet the south wall at the two ends of its bay. */
const SCREEN = houseWall('screen', { x: 2800, y: 0 }, { x: 2800, y: 6000 })
const PARTY = houseWall('party', { x: 5200, y: 0 }, { x: 5200, y: 6000 })

/** The faces of the room that the walls of `boundary` enclose around `x`. */
function roomLines(floor: Floor, boundary: readonly string[], x: number): string[] {
  const record = roomRecord(boundary, { id: 'house-room', anchor: { x, y: 3000 } })
  return faceLines(inputOf({ ...houseProject(floor), roomRecords: [record] }), HOUSE_ROOM)
}

/** The faces of a room of the house with the south bay and these walls added. */
function bayRoomLines(walls: readonly Wall[], boundary: readonly string[], x: number): string[] {
  const floor = houseFloor([southBay()], { walls: [...houseWalls(), ...walls] })
  return roomLines(floor, boundary, x)
}

/**
 * The faces of the room west of the party wall, with `south` drawn the other way, so the room and
 * the facets are on its right.
 */
function turnedHostLines(walls: readonly Wall[]): string[] {
  const all = turned([...houseWalls(), PARTY, ...walls], 'south')
  const floor = houseFloor([southBay({ side: 'positive' })], { walls: all })
  return roomLines(floor, ['south', 'party', 'north', 'west'], 1500)
}

/** The room west of the party wall with `south` turned, from `south` to the wall before it. */
const AROUND_THE_TURNED_HOST = [
  'south right: party left start | west left end',
  `${RIGHT_FACET_2}: ${RIGHT_FACET_1} end | south right ${BETWEEN_ITS_ENDS}`,
  `${RIGHT_FACET_1}: ${RIGHT_FACET_0} end | ${RIGHT_FACET_2} start`,
  `${RIGHT_FACET_0}: party left start | ${RIGHT_FACET_1} start`,
  `party left: ${RIGHT_FACET_0} start | north left start`,
  'north left: party left end | west left start',
  'west left: north left end | south right end',
]

describe('scopeFaces of a room with a bay', () => {
  it('lists the facets in their place, and the side toward the bay last with no neighbor', () => {
    expect(bayRoomLines([], ['south', 'east', 'north', 'west'], 4000)).toEqual([
      'south left: west left end | east left start',
      `${FACET_0}: south left ${BETWEEN_ITS_ENDS} | ${FACET_1} start`,
      `${FACET_1}: ${FACET_0} end | ${FACET_2} start`,
      `${FACET_2}: ${FACET_1} end | south left ${BETWEEN_ITS_ENDS}`,
      'east left: south left end | north left start',
      'north left: east left end | west left start',
      'west left: north left end | south left start',
      'south right: none | none',
    ])
  })

  it('names a partition at the end of the bay as the neighbor of the host wall there', () => {
    expect(bayRoomLines([PARTY], ['south', 'party', 'north', 'west'], 1500)).toEqual([
      'south left: west left end | party left start',
      `${FACET_0}: south left ${BETWEEN_ITS_ENDS} | ${FACET_1} start`,
      `${FACET_1}: ${FACET_0} end | ${FACET_2} start`,
      `${FACET_2}: ${FACET_1} end | party left start`,
      `party left: ${FACET_2} end | north left start`,
      'north left: party left end | west left start',
      'west left: north left end | south left start',
      'south right: none | none',
    ])
  })

  it('goes through the facets on the right of a host wall that is drawn the other way', () => {
    expect(turnedHostLines([])).toEqual([...AROUND_THE_TURNED_HOST, 'south left: none | none'])
  })

  it('keeps the far end of the host wall when a wall splits the last facet before it', () => {
    const fin = houseWall('fin', { x: 4900, y: -300 }, { x: 4500, y: -300 })

    expect(turnedHostLines([fin])).toEqual([
      ...AROUND_THE_TURNED_HOST,
      `fin left: ${RIGHT_FACET_0} ${BETWEEN_ITS_ENDS} | none`,
      `fin right: ${RIGHT_FACET_0} ${BETWEEN_ITS_ENDS} | none`,
      'south left: none | none',
    ])
  })

  it('lists the host wall between the partitions when the bay is as wide as its room', () => {
    const boundary = ['south', 'party', 'north', 'screen']

    const lines = bayRoomLines([PARTY, SCREEN], boundary, 4000)

    const walls = lines.filter((line) => !line.startsWith('bay:'))
    const around = walls.slice(0, -1)
    const from = around.findIndex((line) => line.startsWith('screen right'))
    expect([...around.slice(from), ...around.slice(0, from)]).toEqual([
      `screen right: ${FACET_0} start | north left end`,
      'south left: screen right start | party left start',
      `party left: ${FACET_2} end | north left start`,
      'north left: party left end | screen right end',
    ])
    expect(walls.at(-1)).toBe('south right: none | none')
  })
})
