import { describe, expect, it } from 'vitest'
import {
  houseFloor,
  houseProject,
  houseWall,
  houseWalls,
  southBay,
} from '../bay/bay-house-test-support'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import type { OutdoorFace } from './outdoor-faces'
import { outdoorExtentOf, outdoorFacesOfStory } from './outdoor-faces-of-story'
import { deriveSceneGraph } from './scene-graph'

const PARTITION = houseWall('partition', { x: 6000, y: 0 }, { x: 6000, y: 6000 })
const GARDEN = houseWall('garden', { x: 0, y: 9000 }, { x: 4000, y: 9000 })
// A room built against the southern half of the east wall.
const ANNEX = [
  houseWall('annex-south', { x: 8000, y: 0 }, { x: 10000, y: 0 }),
  houseWall('annex-east', { x: 10000, y: 0 }, { x: 10000, y: 3000 }),
  houseWall('annex-north', { x: 10000, y: 3000 }, { x: 8000, y: 3000 }),
]

const graph = deriveSceneGraph(
  houseProject(houseFloor([southBay()], { walls: [...houseWalls(), PARTITION, GARDEN, ...ANNEX] })),
)
const houseFaces = outdoorFacesOfStory(graph, 'ground')

describe('how much of one side of a wall stands outdoors', () => {
  it.each([
    {
      what: 'the outer side of a house wall',
      wallSide: { wallId: 'north', side: 'right', lengthMm: 8000 },
      extent: 'whole',
    },
    {
      what: 'the right side of a garden wall',
      wallSide: { wallId: 'garden', side: 'right', lengthMm: 4000 },
      extent: 'whole',
    },
    {
      what: 'the left side of a garden wall',
      wallSide: { wallId: 'garden', side: 'left', lengthMm: 4000 },
      extent: 'whole',
    },
    {
      what: 'a side with a room along some of it',
      wallSide: { wallId: 'east', side: 'right', lengthMm: 6000 },
      extent: 'part',
    },
    {
      what: 'the outer side of the host wall of a bay',
      wallSide: { wallId: 'south', side: 'right', lengthMm: 8000 },
      extent: 'part',
    },
    {
      what: 'a side toward a room',
      wallSide: { wallId: 'north', side: 'left', lengthMm: 8000 },
      extent: 'none',
    },
    {
      what: 'a side of a partition',
      wallSide: { wallId: 'partition', side: 'right', lengthMm: 6000 },
      extent: 'none',
    },
  ] as const)('is, for $what, $extent', ({ wallSide, extent }) => {
    expect(outdoorExtentOf(houseFaces, wallSide)).toBe(extent)
  })
})

const LENGTH_MM = 6000
const WITHIN_MM = LENGTH_TOLERANCE_MM / 2
const BEYOND_MM = LENGTH_TOLERANCE_MM * 10

function extentOfSpans(...spans: [number, number][]) {
  const faces: OutdoorFace[] = spans.map(([fromMm, toMm]) => ({
    wallId: 'w1',
    side: 'left',
    fromMm,
    toMm,
  }))
  return outdoorExtentOf(faces, { wallId: 'w1', side: 'left', lengthMm: LENGTH_MM })
}

describe('the outdoor extent of a side with these faces', () => {
  it.each<[string, [number, number][]]>([
    [
      'two faces meet and cover the length',
      [
        [0, 3000],
        [3000, LENGTH_MM],
      ],
    ],
    [
      'the faces come in no order',
      [
        [3000, LENGTH_MM],
        [0, 3000],
      ],
    ],
    ['the start is off by less than the tolerance', [[WITHIN_MM, LENGTH_MM]]],
    ['the end is off by less than the tolerance', [[0, LENGTH_MM - WITHIN_MM]]],
    [
      'a join is off by less than the tolerance',
      [
        [0, 3000],
        [3000 + WITHIN_MM, LENGTH_MM],
      ],
    ],
  ])('is whole when %s', (_, spans) => {
    expect(extentOfSpans(...spans)).toBe('whole')
  })

  it.each<[string, [number, number][]]>([
    ['one face stops short', [[0, 4000]]],
    [
      'two faces leave a gap',
      [
        [0, 2000],
        [4000, LENGTH_MM],
      ],
    ],
    ['the start is off by more than the tolerance', [[BEYOND_MM, LENGTH_MM]]],
    ['the end is off by more than the tolerance', [[0, LENGTH_MM - BEYOND_MM]]],
    [
      'a join is off by more than the tolerance',
      [
        [0, 3000],
        [3000 + BEYOND_MM, LENGTH_MM],
      ],
    ],
  ])('is part when %s', (_, spans) => {
    expect(extentOfSpans(...spans)).toBe('part')
  })

  it('is none when the faces are of another wall or of the other side', () => {
    const faces: OutdoorFace[] = [
      { wallId: 'w2', side: 'left', fromMm: 0, toMm: LENGTH_MM },
      { wallId: 'w1', side: 'right', fromMm: 0, toMm: LENGTH_MM },
    ]

    const extent = outdoorExtentOf(faces, { wallId: 'w1', side: 'left', lengthMm: LENGTH_MM })

    expect(extent).toBe('none')
  })
})
