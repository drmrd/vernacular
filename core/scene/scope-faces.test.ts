import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { scopeFaces } from '../index'
import type { FinishRegionInput, ScopeFace } from '../index'
import type { FinishRegionScope, WallFaceId } from '../model/finish-regions'
import type { Wall } from '../model/types'
import {
  LEFT,
  OUTSIDE,
  houseInput,
  houseWallsBetween,
  inputOf,
  leftRecord,
  partitioned,
} from './finish-region-covers-test-support'
import { ringWalls, roomRecord, wall } from './outdoor-faces-test-support'

const nameOf = ({ wallId, side }: WallFaceId): string => `${wallId} ${side}`

function neighborText(neighbor: ScopeFace['atStart']): string {
  return neighbor === undefined ? 'none' : `${nameOf(neighbor.face)} ${neighbor.end}`
}

/** The faces in the order they come in: each side, then its neighbor at its start and at its end. */
function faceLines(input: FinishRegionInput, scope: FinishRegionScope): string[] {
  return scopeFaces(input, scope).map(
    ({ face, atStart, atEnd }) =>
      `${nameOf(face)}: ${neighborText(atStart)} | ${neighborText(atEnd)}`,
  )
}

/** A neighbor that meets a face between its own two ends, so either end may be named. */
const midway = (face: string): string => `${face} (start|end)`

const lineOf = (pattern: string): unknown =>
  expect.stringMatching(new RegExp(`^${pattern.replace(' | ', ' \\| ')}$`))

function turned(walls: readonly Wall[], turnedId: string): Wall[] {
  return walls.map((each) => (each.id === turnedId ? wall(each.id, each.end, each.start) : each))
}

const AROUND_LEFT_ROOM = [
  'south left: west left end | partition left start',
  'partition left: south left end | north left start',
  'north left: partition left end | west left start',
  'west left: north left end | south left start',
]

describe('scopeFaces of a room', () => {
  it('lists the sides around the room from the first wall of the file, with their neighbors', () => {
    expect(faceLines(houseInput(), LEFT)).toEqual(AROUND_LEFT_ROOM)
  })

  it('measures a wall that is drawn the other way from its own ends', () => {
    const walls = turned(partitioned(), 'partition')

    expect(faceLines(houseInput({ walls }), LEFT)).toEqual([
      'south left: west left end | partition right end',
      'partition right: north left start | south left end',
      'north left: partition right start | west left start',
      'west left: north left end | south left start',
    ])
  })

  it('goes around the same way when the first wall of the file is drawn the other way', () => {
    const walls = turned(partitioned(), 'south')

    expect(faceLines(houseInput({ walls }), LEFT)).toEqual([
      'south right: partition left start | west left end',
      'partition left: south right start | north left start',
      'north left: partition left end | west left start',
      'west left: north left end | south right end',
    ])
  })

  it('follows the outline of an L shaped room around its inside corner', () => {
    const northEast = { x: 3000, y: 4000 }
    const inside = { x: 3000, y: 2000 }
    const walls = [
      wall('south', { x: 0, y: 0 }, { x: 6000, y: 0 }),
      wall('north', northEast, { x: 0, y: 4000 }),
      wall('west', { x: 0, y: 4000 }, { x: 0, y: 0 }),
      wall('step-east', inside, northEast),
      wall('east', { x: 6000, y: 0 }, { x: 6000, y: 2000 }),
      wall('step-north', { x: 6000, y: 2000 }, inside),
    ]
    const ids = walls.map(({ id }) => id)
    const records = [roomRecord(ids, { id: 'left-room', anchor: { x: 1500, y: 1000 } })]

    expect(faceLines(houseInput({ walls, records }), LEFT)).toEqual([
      'south left: west left end | east left start',
      'east left: south left end | step-north left start',
      'step-north left: east left end | step-east left start',
      'step-east left: step-north left end | north left start',
      'north left: step-east left end | west left start',
      'west left: north left end | south left start',
    ])
  })
})

/** The entries after the walls around the left room, in the order of their names. */
const afterTheRoom = (lines: readonly string[]) => lines.slice(AROUND_LEFT_ROOM.length).sort()

describe('scopeFaces of a room with walls that stand inside it', () => {
  it('lists both sides of a free-standing wall last, with no neighbor', () => {
    const rail = wall('rail', { x: 1000, y: 1000 }, { x: 2000, y: 1000 })

    const lines = faceLines(houseInput({ walls: [rail, ...partitioned()] }), LEFT)

    expect(lines.slice(0, AROUND_LEFT_ROOM.length)).toEqual(AROUND_LEFT_ROOM)
    expect(afterTheRoom(lines)).toEqual(['rail left: none | none', 'rail right: none | none'])
  })

  it('lists a stub after the walls around the room, with a neighbor where it joins one', () => {
    const stub = wall('stub', { x: 1500, y: 0 }, { x: 1500, y: 1000 })

    const lines = faceLines(houseInput({ walls: [stub, ...partitioned()] }), LEFT)

    expect(lines.slice(0, AROUND_LEFT_ROOM.length)).toEqual(AROUND_LEFT_ROOM)
    expect(afterTheRoom(lines)).toEqual([
      lineOf(`stub left: ${midway('south left')} | none`),
      lineOf(`stub right: ${midway('south left')} | none`),
    ])
  })

  it('lists the walls of a ring after the walls around the room, in order around the ring', () => {
    const ring = ringWalls('ring', { x: 500, y: 500 }, { x: 1200, y: 1200 })

    const lines = faceLines(houseInput({ walls: [...ring, ...partitioned()] }), LEFT)

    expect(lines).toEqual([
      ...AROUND_LEFT_ROOM,
      'ring-south right: ring-west right end | ring-east right start',
      'ring-west right: ring-north right end | ring-south right start',
      'ring-north right: ring-east right end | ring-west right start',
      'ring-east right: ring-south right end | ring-north right start',
    ])
  })
})

describe('scopeFaces of a room with a bay', () => {
  const room = roomRecord(['south', 'east', 'north', 'west'], { id: 'house-room' })
  const input = () => inputOf({ ...houseProject(houseFloor([southBay()])), roomRecords: [room] })
  const facet = (index: number) => `bay:bay-1:facet:${index} left`

  it('lists the facets in their place, and the side toward the bay last with no neighbor', () => {
    expect(faceLines(input(), { kind: 'room', roomRecordId: 'house-room' })).toEqual([
      'south left: west left end | east left start',
      lineOf(`${facet(0)}: ${midway('south left')} | ${facet(1)} start`),
      `${facet(1)}: ${facet(0)} end | ${facet(2)} start`,
      lineOf(`${facet(2)}: ${facet(1)} end | ${midway('south left')}`),
      'east left: south left end | north left start',
      'north left: east left end | west left start',
      'west left: north left end | south left start',
      'south right: none | none',
    ])
  })
})

/** South, west, north, east: the other way around from the sides toward a room. */
const AROUND_THE_HOUSE = [
  'south right: west right end | east right start',
  'west right: north right end | south right start',
  'north right: east right end | west right start',
  'east right: south right end | north right start',
]

const GARDEN = wall('garden', { x: 3000, y: 0 }, { x: 3000, y: -2000 })

describe('scopeFaces of the outside of a story', () => {
  it('goes around the house the other way, and lists a side that a partition splits once', () => {
    expect(faceLines(houseInput(), OUTSIDE)).toEqual(AROUND_THE_HOUSE)
  })

  it('lists each side once where a garden wall joins the house', () => {
    const input = houseInput({ walls: [...houseWallsBetween(), GARDEN], records: [leftRecord()] })

    const faces = scopeFaces(input, OUTSIDE)

    expect(faces.map(({ face }) => nameOf(face)).sort()).toEqual([
      'east right',
      'garden left',
      'garden right',
      'north right',
      'south right',
      'west right',
    ])
    expect(faceLines(input, OUTSIDE)).toContain(AROUND_THE_HOUSE[0])
  })

  it('lists no face for the outside of another story', () => {
    expect(scopeFaces(houseInput(), { kind: 'story-exterior', floorId: 'upper' })).toEqual([])
  })
})
