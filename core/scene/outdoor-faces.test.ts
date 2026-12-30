import { describe, expect, it } from 'vitest'
import { houseFloor, southBay } from '../bay/bay-house-test-support'
import type { Wall } from '../model/types'
import { outdoorFaceAt, outdoorFaces, type OutdoorFace } from './outdoor-faces'
import {
  DEPTH_MM,
  HOUSE_FACES,
  HOUSE_WALLS,
  WIDTH_MM,
  faceLines,
  facesOf,
  facesOfFloor,
  geometryWithRecord,
  ringWalls,
  roomRecord,
  wall,
} from './outdoor-faces-test-support'

const YARD_DEPTH_MM = 3000
const YARD_NORTH_EAST = { x: WIDTH_MM, y: DEPTH_MM + YARD_DEPTH_MM }
const YARD_NORTH_WEST = { x: 0, y: DEPTH_MM + YARD_DEPTH_MM }

/** The house with three more walls that close a yard against its north wall. */
const HOUSE_AND_YARD: readonly Wall[] = [
  ...HOUSE_WALLS,
  wall('yard-east', { x: WIDTH_MM, y: DEPTH_MM }, YARD_NORTH_EAST),
  wall('yard-north', YARD_NORTH_EAST, YARD_NORTH_WEST),
  wall('yard-west', YARD_NORTH_WEST, { x: 0, y: DEPTH_MM }),
]

const YARD_WEST_MM = 3000

/** The house with a yard that reaches along only a part of its north wall. */
const HOUSE_AND_SHORT_YARD: readonly Wall[] = [
  ...HOUSE_WALLS,
  wall('yard-east', { x: WIDTH_MM, y: DEPTH_MM }, YARD_NORTH_EAST),
  wall('yard-north', YARD_NORTH_EAST, { x: YARD_WEST_MM, y: YARD_NORTH_EAST.y }),
  wall('yard-west', { x: YARD_WEST_MM, y: YARD_NORTH_EAST.y }, { x: YARD_WEST_MM, y: DEPTH_MM }),
]

const HOUSE_AND_RING: readonly Wall[] = [
  ...HOUSE_WALLS,
  ...ringWalls('ring', { x: 2000, y: 1000 }, { x: 4000, y: 3000 }),
]

describe('outdoorFaces of a wall beside a room', () => {
  it('lie on the outer side of each wall of a house, along its whole length', () => {
    expect(facesOf(HOUSE_WALLS)).toEqual(HOUSE_FACES)
  })

  it('follow the side of a wall that is drawn the other way', () => {
    const turned = wall('south', { x: WIDTH_MM, y: 0 }, { x: 0, y: 0 })

    expect(facesOf([turned, ...HOUSE_WALLS.slice(1)])).toEqual([
      'east right 0 to 4000',
      'north right 0 to 6000',
      'south left 0 to 6000',
      'west right 0 to 4000',
    ])
  })

  it('cross the junctions of a partition as one face, and leave the partition out', () => {
    const partition = wall('partition', { x: 3000, y: 0 }, { x: 3000, y: DEPTH_MM })

    expect(facesOf([...HOUSE_WALLS, partition])).toEqual(HOUSE_FACES)
  })

  it('skip the stretch of a wall that a neighbor room covers', () => {
    const neighbor = [
      wall('neighbor-south', { x: WIDTH_MM, y: 1000 }, { x: 8000, y: 1000 }),
      wall('neighbor-east', { x: 8000, y: 1000 }, { x: 8000, y: 3000 }),
      wall('neighbor-north', { x: 8000, y: 3000 }, { x: WIDTH_MM, y: 3000 }),
    ]

    expect(facesOf([...HOUSE_WALLS, ...neighbor])).toEqual([
      'east right 0 to 1000',
      'east right 3000 to 4000',
      'neighbor-east right 0 to 2000',
      'neighbor-north right 0 to 2000',
      'neighbor-south right 0 to 2000',
      'north right 0 to 6000',
      'south right 0 to 6000',
      'west right 0 to 4000',
    ])
  })
})

describe('outdoorFaces beside a yard', () => {
  it('leave out the wall between the house and a yard with no purpose', () => {
    expect(facesOf(HOUSE_AND_YARD)).toEqual([
      'east right 0 to 4000',
      'south right 0 to 6000',
      'west right 0 to 4000',
      'yard-east right 0 to 3000',
      'yard-north right 0 to 6000',
      'yard-west right 0 to 3000',
    ])
  })

  it.each(['courtyard', 'light-well'])(
    'lie on the yard side of the house and both sides of the yard walls for a %s',
    (purpose) => {
      const record = roomRecord(['north', 'yard-east', 'yard-north', 'yard-west'], { purpose })

      const geometry = geometryWithRecord(HOUSE_AND_YARD, record)

      expect(faceLines(outdoorFaces(geometry))).toEqual([
        'east right 0 to 4000',
        'north right 0 to 6000',
        'south right 0 to 6000',
        'west right 0 to 4000',
        'yard-east left 0 to 3000',
        'yard-east right 0 to 3000',
        'yard-north left 0 to 6000',
        'yard-north right 0 to 6000',
        'yard-west left 0 to 3000',
        'yard-west right 0 to 3000',
      ])
    },
  )

  it('cross from a courtyard to the open air as one face of the house wall', () => {
    const record = roomRecord(['north', 'yard-east', 'yard-north', 'yard-west'], {
      purpose: 'courtyard',
    })

    const geometry = geometryWithRecord(HOUSE_AND_SHORT_YARD, record)

    expect(faceLines(outdoorFaces(geometry))).toEqual([
      'east right 0 to 4000',
      'north right 0 to 6000',
      'south right 0 to 6000',
      'west right 0 to 4000',
      'yard-east left 0 to 3000',
      'yard-east right 0 to 3000',
      'yard-north left 0 to 3000',
      'yard-north right 0 to 3000',
      'yard-west left 0 to 3000',
      'yard-west right 0 to 3000',
    ])
  })

  it('lie on only the open part of a house wall beside a shorter yard with no purpose', () => {
    expect(facesOf(HOUSE_AND_SHORT_YARD)).toEqual([
      'east right 0 to 4000',
      'north right 3000 to 6000',
      'south right 0 to 6000',
      'west right 0 to 4000',
      'yard-east right 0 to 3000',
      'yard-north right 0 to 3000',
      'yard-west right 0 to 3000',
    ])
  })

  it('leave out a ring of walls in a room when the ring has no purpose', () => {
    expect(facesOf(HOUSE_AND_RING)).toEqual(HOUSE_FACES)
  })

  it('lie on the inner side of a ring of walls that is a courtyard', () => {
    const ring = ['ring-south', 'ring-east', 'ring-north', 'ring-west']
    const record = roomRecord(ring, { purpose: 'courtyard' })

    const geometry = geometryWithRecord(HOUSE_AND_RING, record)

    expect(faceLines(outdoorFaces(geometry))).toEqual([
      'east right 0 to 4000',
      'north right 0 to 6000',
      'ring-east left 0 to 2000',
      'ring-north left 0 to 2000',
      'ring-south left 0 to 2000',
      'ring-west left 0 to 2000',
      'south right 0 to 6000',
      'west right 0 to 4000',
    ])
  })
})

describe('outdoorFaces from the walls of the story', () => {
  it('lie on the outer side of each facet of a bay, and not across the bay', () => {
    expect(facesOfFloor(houseFloor([southBay()]))).toEqual([
      'bay:bay-1:facet:0 right 0 to 849',
      'bay:bay-1:facet:1 right 0 to 1200',
      'bay:bay-1:facet:2 right 0 to 849',
      'east right 0 to 6000',
      'north right 0 to 8000',
      'south right 0 to 2800',
      'south right 5200 to 8000',
      'west right 0 to 6000',
    ])
  })

  it('do not change for a custom outline that a room record stores', () => {
    const innerFaces = [
      { x: 50, y: 50 },
      { x: 5950, y: 50 },
      { x: 5950, y: 3950 },
      { x: 50, y: 3950 },
    ]
    const record = roomRecord(['south', 'east', 'north', 'west'], { customPolygon: innerFaces })

    const geometry = geometryWithRecord(HOUSE_WALLS, record)

    expect(faceLines(outdoorFaces(geometry))).toEqual(HOUSE_FACES)
  })

  it.each([
    ['a wall drawn on part of another wall', { x: 1000, y: 0 }, { x: 3000, y: 0 }],
    ['a wall with no length', { x: 2000, y: 2000 }, { x: 2000, y: 2000 }],
    ['a wall that stands free in a room', { x: 1000, y: 2000 }, { x: 3000, y: 2000 }],
  ])('have nothing for %s', (_, start, end) => {
    expect(facesOf([...HOUSE_WALLS, wall('extra', start, end)])).toEqual(HOUSE_FACES)
  })
})

describe('outdoorFaceAt', () => {
  const west: OutdoorFace = { wallId: 'south', side: 'right', fromMm: 0, toMm: 2800 }
  const east: OutdoorFace = { wallId: 'south', side: 'right', fromMm: 5200, toMm: 8000 }
  const faces = [west, east]

  it.each([
    ['inside the first face', 1000, west],
    ['inside the second face', 6000, east],
    ['at the start of the first face', 0, west],
    ['at the end of the first face', 2800, west],
    ['at the start of the second face', 5200, east],
    ['at the end of the second face', 8000, east],
    ['between two faces of the side', 4000, undefined],
  ])('gives the face that holds a place %s', (_, alongMm, expected) => {
    expect(outdoorFaceAt(faces, { wallId: 'south', side: 'right', alongMm })).toBe(expected)
  })

  it.each([
    ['the other side of the wall', 'south', 'left'],
    ['another wall', 'east', 'right'],
  ] as const)('gives nothing for a place on %s', (_, wallId, side) => {
    expect(outdoorFaceAt(faces, { wallId, side, alongMm: 1000 })).toBeUndefined()
  })
})
