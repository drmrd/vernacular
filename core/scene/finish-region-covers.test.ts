import { describe, expect, it } from 'vitest'
import { houseFloor, houseProject, southBay } from '../bay/bay-house-test-support'
import { regionKey } from '../commands/testing/finish-region-fixture'
import { colorFromHex } from '../color/color'
import { finishRegionFaces, finishRegionRef, wallFaceCovers } from '../index'
import type { FinishRegionInput } from '../index'
import { solidTreatment } from '../model/paint'
import {
  LEFT,
  OUTSIDE,
  RIGHT,
  alongSpans,
  atEnd,
  atStart,
  band,
  coverLines,
  extentText,
  fromBottom,
  houseInput,
  houseWallsBetween,
  inputOf,
  leftRecord,
  partitioned,
  regionLines,
  regionOfCover,
  side,
} from './finish-region-covers-test-support'
import { roomRecord, wall } from './outdoor-faces-test-support'

const WAINSCOT = band('wainscot', LEFT)

const LEFT_ROOM_FACES = [
  'north left: 3050 to 5950 at 0 to 900',
  'partition left: 50 to 3950 at 0 to 900',
  'south left: 50 to 2950 at 0 to 900',
  'west left: 50 to 3950 at 0 to 900',
]

/** The lines of `LEFT_ROOM_FACES` as covers of one region. */
function coversBy(regionId: string, faces: readonly string[]): string[] {
  return faces.map((line) => line.replace(': ', ` ${regionId}: `))
}

/** One name for each entry, so a wall side that is listed twice shows twice. */
function sidesOf(entries: readonly { wallId: string; side: string }[]): string[] {
  return entries.map(({ wallId, side: which }) => `${wallId} ${which}`).sort()
}

function surfacesOf(input: FinishRegionInput) {
  return wallFaceCovers(input).flatMap(({ covers }) => covers.map(({ surface }) => surface))
}

describe('wallFaceCovers of a band in a room', () => {
  it('covers every face toward the room to its visible ends, and no other face', () => {
    const input = houseInput({ regions: [WAINSCOT] })

    expect(coverLines(input)).toEqual(coversBy('wainscot', LEFT_ROOM_FACES))
    expect(surfacesOf(input)).toEqual(LEFT_ROOM_FACES.map(() => finishRegionRef(WAINSCOT)))
  })

  it('gives no cover for a region with no paint entry', () => {
    const input = houseInput({ regions: [WAINSCOT], unpainted: true })

    expect(coverLines(input)).toEqual([])
  })

  it.each([
    ['with', false],
    ['without', true],
  ])('gives the pieces of a region %s a paint entry', (_, unpainted) => {
    const input = houseInput({ regions: [WAINSCOT], unpainted })

    expect(regionLines(input, 'wainscot')).toEqual(LEFT_ROOM_FACES)
  })

  it('leaves out a face that the run excepts', () => {
    const run = { kind: 'all' as const, except: [side('west', 'left')] }

    const input = houseInput({ regions: [band('wainscot', LEFT, { run })] })

    expect(coverLines(input)).toEqual(coversBy('wainscot', LEFT_ROOM_FACES.slice(0, 3)))
  })

  it('covers the stretch of a listed side that faces the room, and not the one that does not', () => {
    const run = alongSpans(side('south', 'left'))

    const input = houseInput({ regions: [band('wainscot', LEFT, { run })] })

    expect(coverLines(input)).toEqual(['south left wainscot: 50 to 2950 at 0 to 900'])
  })

  it('covers every span that a run lists for one wall side', () => {
    const run = alongSpans(
      { ...side('south', 'left'), from: atStart(0), to: atStart(450) },
      { ...side('south', 'left'), from: atEnd(600) },
    )

    const input = houseInput({ regions: [band('wainscot', LEFT, { run })] })

    expect(coverLines(input)).toEqual([
      'south left wainscot: 2350 to 2950 at 0 to 900',
      'south left wainscot: 50 to 500 at 0 to 900',
    ])
  })

  it('keeps a face in one stretch where a wall joins its other side', () => {
    const outside = wall('garden', { x: 1500, y: 0 }, { x: 1500, y: -2000 })

    const input = houseInput({ walls: [...partitioned(), outside], regions: [WAINSCOT] })

    expect(coverLines(input)).toEqual(coversBy('wainscot', LEFT_ROOM_FACES))
  })

  it('lists regions that overlap on a face, the later one of the project first', () => {
    const chair = band('chair', LEFT, { bottom: fromBottom(600), top: fromBottom(1200) })

    const input = houseInput({ regions: [WAINSCOT, chair] })

    const order = wallFaceCovers(input)
      .map(({ covers }) => covers.map(regionOfCover))
      .filter((regionIds) => regionIds.length > 0)
    expect(order).toEqual(LEFT_ROOM_FACES.map(() => ['chair', 'wainscot']))
  })
})

describe('wallFaceCovers of a region whose room is not there', () => {
  const absent = leftRecord({
    id: 'absent-room',
    boundary: [{ wallId: 'gone-south' }, { wallId: 'gone-east' }],
    anchor: { x: 20_000, y: 20_000 },
  })

  it('gives no cover when the record of the region binds to no room', () => {
    const region = band('dado', { kind: 'room', roomRecordId: 'absent-room' })

    const input = houseInput({ records: [leftRecord(), absent], regions: [region] })

    expect(input.geometry.setAside.unboundRecordIds).toContain('absent-room')
    expect(coverLines(input)).toEqual([])
  })

  it('shows on a merged room the regions of the record that holds it, and no other', () => {
    const regions = [band('dado', LEFT), band('frieze', RIGHT)]

    const input = houseInput({ walls: houseWallsBetween(), regions })

    expect(input.geometry.rooms.map((room) => room.recordId)).toEqual(['left-room'])
    expect(coverLines(input)).toEqual([
      'east left dado: 50 to 3950 at 0 to 900',
      'north left dado: 50 to 5950 at 0 to 900',
      'south left dado: 50 to 5950 at 0 to 900',
      'west left dado: 50 to 3950 at 0 to 900',
    ])
  })
})

const WATER_TABLE = band('water-table', OUTSIDE)

const YARD = [
  wall('yard-east', { x: 6000, y: 4000 }, { x: 6000, y: 7000 }),
  wall('yard-north', { x: 6000, y: 7000 }, { x: 0, y: 7000 }),
  wall('yard-west', { x: 0, y: 7000 }, { x: 0, y: 4000 }),
]

const GARDEN = wall('garden', { x: 3000, y: 0 }, { x: 3000, y: -2000 })

const covered = (lines: readonly string[]) =>
  lines.map((line) => line.replace(': ', ' water-table: ') + ' at 0 to 900')

describe('wallFaceCovers of a band outside a story', () => {
  it('covers every outdoor face to its visible ends, and no face toward a room', () => {
    const input = houseInput({ regions: [WATER_TABLE] })

    expect(coverLines(input)).toEqual(
      covered([
        'east right: -50 to 4050',
        'north right: -50 to 6050',
        'south right: -50 to 6050',
        'west right: -50 to 4050',
      ]),
    )
    expect(surfacesOf(input)[0]).toEqual(finishRegionRef(WATER_TABLE))
  })

  it('gives no cover for the outside of another story', () => {
    const region = band('belt', { kind: 'story-exterior', floorId: 'upper' })

    expect(coverLines(houseInput({ regions: [region] }))).toEqual([])
  })

  it('covers the faces toward a courtyard', () => {
    const house = roomRecord(['south', 'east', 'north', 'west'], { id: 'house-room' })
    const yard = roomRecord(['north', 'yard-east', 'yard-north', 'yard-west'], {
      id: 'yard',
      purpose: 'courtyard',
    })
    const walls = [...houseWallsBetween(), ...YARD]

    const input = houseInput({ walls, records: [house, yard], regions: [WATER_TABLE] })

    expect(coverLines(input)).toEqual(
      covered([
        'east right: -50 to 4000',
        'north right: 50 to 5950',
        'south right: -50 to 6050',
        'west right: 0 to 4050',
        'yard-east left: 50 to 2950',
        'yard-east right: 0 to 3050',
        'yard-north left: 50 to 5950',
        'yard-north right: -50 to 6050',
        'yard-west left: 50 to 2950',
        'yard-west right: -50 to 3000',
      ]),
    )
  })

  it('splits a face where a garden wall joins it, and ends a free wall at its own end', () => {
    const input = houseInput({ walls: [...partitioned(), GARDEN], regions: [WATER_TABLE] })

    expect(coverLines(input)).toEqual(
      covered([
        'east right: -50 to 4050',
        'garden left: 50 to 2000',
        'garden right: 50 to 2000',
        'north right: -50 to 6050',
        'south right: -50 to 2950',
        'south right: 3050 to 6050',
        'west right: -50 to 4050',
      ]),
    )
    expect(extentText(input, OUTSIDE, side('south', 'right'))).toBe('-50 to 6050 at 0 to 2400')
  })
})

describe('the wall sides that the covers and the faces of a region list', () => {
  it('names a side that a garden wall splits once, and no side outside the scope', () => {
    const input = houseInput({ walls: [...partitioned(), GARDEN], regions: [WATER_TABLE] })
    const outdoors = [
      'east right',
      'garden left',
      'garden right',
      'north right',
      'south right',
      'west right',
    ]

    expect(sidesOf(wallFaceCovers(input))).toEqual(outdoors)
    expect(sidesOf(finishRegionFaces(input, 'water-table'))).toEqual(outdoors)
  })

  it('names for one region no excepted side and no side of another region', () => {
    const run = { kind: 'all' as const, except: [side('west', 'left')] }
    const regions = [band('wainscot', LEFT, { run }), WATER_TABLE]

    const faces = finishRegionFaces(houseInput({ regions }), 'wainscot')

    expect(sidesOf(faces)).toEqual(['north left', 'partition left', 'south left'])
  })
})

describe('wallFaceCovers of a room with a bay', () => {
  const room = roomRecord(['south', 'east', 'north', 'west'], { id: 'house-room' })
  const region = band('wainscot', { kind: 'room', roomRecordId: 'house-room' })
  const bayInput = () =>
    inputOf({
      ...houseProject(houseFloor([southBay()])),
      roomRecords: [room],
      finishRegions: [region],
      paint: { [regionKey('wainscot')]: solidTreatment(colorFromHex('#9aa583'), 'satin') },
    })

  it('covers each facet, the wall beside the bay, and both sides of the open stretch', () => {
    expect(coverLines(bayInput())).toEqual(
      coversBy('wainscot', [
        'bay:bay-1:facet:0 left: -31 to 817 at 0 to 900',
        'bay:bay-1:facet:1 left: 31 to 1169 at 0 to 900',
        'bay:bay-1:facet:2 left: 31 to 880 at 0 to 900',
        'east left: 75 to 5925 at 0 to 900',
        'north left: 75 to 7925 at 0 to 900',
        'south left: 75 to 7925 at 0 to 900',
        'south right: 2800 to 5200 at 0 to 900',
        'west left: 75 to 5925 at 0 to 900',
      ]),
    )
  })

  it('gives the side toward the room one extent from corner to corner', () => {
    const scope = { kind: 'room' as const, roomRecordId: 'house-room' }

    expect(extentText(bayInput(), scope, side('south', 'left'))).toBe('75 to 7925 at 0 to 2700')
  })
})
