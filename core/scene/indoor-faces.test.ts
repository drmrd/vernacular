import { describe, expect, it } from 'vitest'
import { houseFloor, houseWall, houseWalls, southBay } from '../bay/bay-house-test-support'
import type { RoomRecord, Wall } from '../model/types'
import { deriveFloorPlanGeometry, type FloorPlanGeometry } from '../topology/floor-plan-geometry'
import { indoorFaces } from './indoor-faces'
import {
  geometryOfWalls,
  indoorLines,
  roomAt,
  sidesNotCoveredOnce,
  type RoomPlaces,
} from './indoor-faces-test-support'
import {
  DEPTH_MM,
  HOUSE_WALLS,
  geometryWithRecord,
  ringWalls,
  roomRecord,
  wall,
} from './outdoor-faces-test-support'

const HOUSE_IDS = ['south', 'east', 'north', 'west']
const RING_IDS = ['ring-south', 'ring-east', 'ring-north', 'ring-west']
const RING_WALLS = ringWalls('ring', { x: 2000, y: 1000 }, { x: 4000, y: 3000 })
const PARTITION = wall('partition', { x: 3000, y: 0 }, { x: 3000, y: DEPTH_MM })
const STUB = wall('stub', { x: 3000, y: 0 }, { x: 3000, y: 2000 })

const HOUSE: RoomPlaces = { house: { x: 1000, y: 2000 } }
const HOUSE_AND_RING: RoomPlaces = { ...HOUSE, ring: { x: 3000, y: 1500 } }

const EAST_NORTH_WEST = [
  'east left 0 to 4000 in house',
  'north left 0 to 6000 in house',
  'west left 0 to 4000 in house',
]
const HOUSE_LINES = ['south left 0 to 6000 in house', ...EAST_NORTH_WEST]
const STUB_LINES = [...HOUSE_LINES, 'stub left 0 to 2000 in house', 'stub right 0 to 2000 in house']
const OUTER_RING_LINES = RING_IDS.map((id) => `${id} right 0 to 2000 in house`)
const INNER_AND_OUTER_RING_LINES = RING_IDS.flatMap((id) => [
  `${id} left 0 to 2000 in ring`,
  `${id} right 0 to 2000 in house`,
])

const withHouse = (...added: readonly Wall[]) => geometryOfWalls([...HOUSE_WALLS, ...added])

const houseWithRecord = (added: readonly Wall[], record: RoomRecord) =>
  geometryWithRecord([...HOUSE_WALLS, ...added], record)

function outlineEastOfStub(): FloorPlanGeometry {
  const customPolygon = [
    { x: 3100, y: 50 },
    { x: 5950, y: 50 },
    { x: 5950, y: 3950 },
    { x: 3100, y: 3950 },
  ]
  return houseWithRecord([STUB], roomRecord([...HOUSE_IDS, 'stub'], { customPolygon }))
}

interface Case {
  readonly name: string
  readonly geometry: () => FloorPlanGeometry
  readonly places: RoomPlaces
  readonly lines: readonly string[]
}

const CASES_OF_ONE_WALL_SIDE: readonly Case[] = [
  { name: 'a house of one room', geometry: () => withHouse(), places: HOUSE, lines: HOUSE_LINES },
  {
    name: 'a house with its south wall drawn the other way',
    geometry: () =>
      geometryOfWalls([wall('south', { x: 6000, y: 0 }, { x: 0, y: 0 }), ...HOUSE_WALLS.slice(1)]),
    places: HOUSE,
    lines: ['south right 0 to 6000 in house', ...EAST_NORTH_WEST],
  },
  {
    name: 'two rooms with a partition between them',
    geometry: () => withHouse(PARTITION),
    places: { west: { x: 1500, y: 2000 }, east: { x: 4500, y: 2000 } },
    lines: [
      'south left 0 to 3000 in west',
      'south left 3000 to 6000 in east',
      'east left 0 to 4000 in east',
      'north left 0 to 3000 in east',
      'north left 3000 to 6000 in west',
      'west left 0 to 4000 in west',
      'partition left 0 to 4000 in west',
      'partition right 0 to 4000 in east',
    ],
  },
  { name: 'a stub in a room', geometry: () => withHouse(STUB), places: HOUSE, lines: STUB_LINES },
  {
    name: 'a free-standing wall in a room',
    geometry: () => withHouse(wall('screen', { x: 1000, y: 2000 }, { x: 3000, y: 2000 })),
    places: { house: { x: 500, y: 500 } },
    lines: [...HOUSE_LINES, 'screen left 0 to 2000 in house', 'screen right 0 to 2000 in house'],
  },
]

const CASES_BESIDE_OTHER_WALLS: readonly Case[] = [
  {
    name: 'a ring of walls in a room',
    geometry: () => withHouse(...RING_WALLS),
    places: HOUSE_AND_RING,
    lines: [...HOUSE_LINES, ...INNER_AND_OUTER_RING_LINES],
  },
  {
    name: 'a free wall inside a ring of walls',
    geometry: () =>
      withHouse(...RING_WALLS, wall('screen', { x: 2500, y: 2000 }, { x: 3500, y: 2000 })),
    places: HOUSE_AND_RING,
    lines: [
      ...HOUSE_LINES,
      ...INNER_AND_OUTER_RING_LINES,
      'screen left 0 to 1000 in ring',
      'screen right 0 to 1000 in ring',
    ],
  },
  {
    name: 'a ring of walls that is a courtyard',
    geometry: () => houseWithRecord(RING_WALLS, roomRecord(RING_IDS, { purpose: 'courtyard' })),
    places: HOUSE,
    lines: [...HOUSE_LINES, ...OUTER_RING_LINES],
  },
  {
    name: 'a wall that runs out of the house',
    geometry: () => withHouse(wall('spur', { x: 3000, y: 2000 }, { x: 3000, y: -2000 })),
    places: HOUSE,
    lines: [...HOUSE_LINES, 'spur left 0 to 2000 in house', 'spur right 0 to 2000 in house'],
  },
  {
    name: 'a garden wall away from the house',
    geometry: () => withHouse(wall('garden', { x: 1000, y: 9000 }, { x: 5000, y: 9000 })),
    places: HOUSE,
    lines: HOUSE_LINES,
  },
  {
    name: 'three walls that close no room',
    geometry: () => geometryOfWalls(HOUSE_WALLS.slice(0, 3)),
    places: {},
    lines: [],
  },
  {
    name: 'a room with a stored custom outline',
    geometry: outlineEastOfStub,
    places: { house: { x: 4500, y: 2000 } },
    lines: STUB_LINES,
  },
]

const BAY_PLACES: RoomPlaces = { house: { x: 1000, y: 3000 } }
const BAY_WALL_IDS = [...HOUSE_IDS, ...[0, 1, 2].map((index) => `bay:bay-1:facet:${index}`)]

function bayCourtyard(): FloorPlanGeometry {
  const record = roomRecord(BAY_WALL_IDS, { purpose: 'courtyard' })
  const geometry = deriveFloorPlanGeometry(houseFloor([southBay()]), { records: [record] })
  expect(geometry.rooms.map((room) => room.recordId)).toEqual([record.id])
  return geometry
}

const DIVIDED_PLACES: RoomPlaces = { west: { x: 1000, y: 3000 }, east: { x: 7000, y: 3000 } }

/** The house with a bay, divided into two rooms by a partition from the front of the bay. */
function dividedBay(atMm: number): FloorPlanGeometry {
  const partition = houseWall('partition', { x: atMm, y: -600 }, { x: atMm, y: 6000 })
  return deriveFloorPlanGeometry(houseFloor([southBay()], { walls: [...houseWalls(), partition] }))
}

const CASES_OF_A_BAY: readonly Case[] = [
  {
    name: 'a house with a bay',
    geometry: () => deriveFloorPlanGeometry(houseFloor([southBay()])),
    places: BAY_PLACES,
    lines: [
      'south left 0 to 2800 in house',
      'south left 2800 to 5200 in house',
      'south left 5200 to 8000 in house',
      'south right 2800 to 5200 in house',
      'east left 0 to 6000 in house',
      'north left 0 to 8000 in house',
      'west left 0 to 6000 in house',
      'bay:bay-1:facet:0 left 0 to 849 in house',
      'bay:bay-1:facet:1 left 0 to 1200 in house',
      'bay:bay-1:facet:2 left 0 to 849 in house',
    ],
  },
  { name: 'a courtyard with a bay', geometry: bayCourtyard, places: BAY_PLACES, lines: [] },
  {
    name: 'a bay divided by a partition west of its middle',
    geometry: () => dividedBay(3500),
    places: DIVIDED_PLACES,
    lines: [
      'south left 0 to 2800 in west',
      'south left 2800 to 5200 in east',
      'south left 5200 to 8000 in east',
      'south right 2800 to 5200 in east',
      'east left 0 to 6000 in east',
      'north left 0 to 4500 in east',
      'north left 4500 to 8000 in west',
      'west left 0 to 6000 in west',
      'partition left 0 to 6600 in west',
      'partition right 0 to 6600 in east',
      'bay:bay-1:facet:0 left 0 to 849 in west',
      'bay:bay-1:facet:1 left 0 to 100 in west',
      'bay:bay-1:facet:1 left 100 to 1200 in east',
      'bay:bay-1:facet:2 left 0 to 849 in east',
    ],
  },
  {
    name: 'a bay divided by a partition east of its middle',
    geometry: () => dividedBay(4500),
    places: DIVIDED_PLACES,
    lines: [
      'south left 0 to 2800 in west',
      'south left 2800 to 5200 in west',
      'south left 5200 to 8000 in east',
      'south right 2800 to 5200 in west',
      'east left 0 to 6000 in east',
      'north left 0 to 3500 in east',
      'north left 3500 to 8000 in west',
      'west left 0 to 6000 in west',
      'partition left 0 to 6600 in west',
      'partition right 0 to 6600 in east',
      'bay:bay-1:facet:0 left 0 to 849 in west',
      'bay:bay-1:facet:1 left 0 to 1100 in west',
      'bay:bay-1:facet:1 left 1100 to 1200 in east',
      'bay:bay-1:facet:2 left 0 to 849 in east',
    ],
  },
]

const CASES = [...CASES_OF_ONE_WALL_SIDE, ...CASES_BESIDE_OTHER_WALLS, ...CASES_OF_A_BAY]

describe('indoorFaces', () => {
  it.each(CASES)('names the room along each stretch of $name', ({ geometry, places, lines }) => {
    expect(indoorLines(geometry(), places)).toEqual(lines)
  })

  it.each(CASES)(
    'shares each wall side of $name with the outdoor faces, with no gap or overlap',
    ({ geometry }) => {
      expect(sidesNotCoveredOnce(geometry())).toEqual([])
    },
  )

  it('gives the room of a face by its scene id and its story', () => {
    const geometry = withHouse()
    const { id } = roomAt(geometry, { x: 1000, y: 2000 })

    const rooms = indoorFaces(geometry).map((face) => face.room)

    expect(rooms).toEqual(HOUSE_IDS.map(() => ({ id, floorId: geometry.floorId })))
  })

  it('gives the record of a room that is bound to one', () => {
    const geometry = houseWithRecord([], roomRecord(HOUSE_IDS))
    const { id } = roomAt(geometry, { x: 1000, y: 2000 })

    const rooms = indoorFaces(geometry).map((face) => face.room)

    const room = { id, floorId: geometry.floorId, recordId: 'room-record' }
    expect(rooms).toEqual(HOUSE_IDS.map(() => room))
  })
})
