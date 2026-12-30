import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { cheekWallThickness, DEFAULT_PORCH_CHEEK_WALLS, flightBlocks } from '../index'
import type { Porch, PorchCheekWalls } from '../model/porch'
import {
  extent,
  RUN_MM,
  sampleLines,
  SLOPE_STARTS_MM,
  SLOPED,
  topLines,
  treadsAcross,
  unwalled,
  walled,
} from './porch-cheek-walls-test-support'
import { about, across, flightOf, GRADE_MM } from './porch-flight-test-support'
import { porchEdgeStations } from './porch-stations'
import { flightFoot } from './porch-steps'

const ONE_RISER_GRADE_MM = -640
const WALL_AREA_MM2 = 200 * RUN_MM
const FLIGHT_AREA_MM2 = 1200 * RUN_MM

describe('the cheek walls of a flight of porch steps', () => {
  it('stands one wall along each side, its top level and then down with the treads', () => {
    const flight = flightOf(walled())

    expect(topLines(flight)).toStrictEqual(
      sampleLines([
        [0, -450],
        [SLOPE_STARTS_MM, -450],
        [RUN_MM, -812.5],
      ]),
    )
    expect(flight.cheekWalls.map(({ bottom }) => bottom)).toStrictEqual([GRADE_MM, GRADE_MM])
  })

  it('draws each wall from the outline of the porch to the foot, counterclockwise', () => {
    const footprints = flightOf(walled()).cheekWalls.map(({ footprint }) => footprint)

    expect(
      footprints.map((corners) => ({
        corners: corners.length,
        x: extent(corners.map(({ x }) => x)),
        y: extent(corners.map(({ y }) => y)),
        area: polygonArea(corners),
      })),
    ).toStrictEqual(
      [
        [2400, 2600],
        [3400, 3600],
      ].map(([from = 0, to = 0]) => ({
        corners: 4,
        x: [about(from), about(to)],
        y: [about(-RUN_MM), about(0)],
        area: about(WALL_AREA_MM2),
      })),
    )
  })

  it('runs the treads, slabs, and bases between the walls, at the same depths and heights', () => {
    const flight = flightOf(walled())
    const between = (near: number, far: number) => across([2600, 3400], near, far)
    const tread = (top: number, nosing: [number, number], slabFrom: number) => ({
      corners: between(...nosing),
      top: about(top),
      slab: {
        corners: between(slabFrom, nosing[1]),
        bottom: about(top - 75),
        base: between(slabFrom, nosing[1] - 30),
      },
    })

    expect(flight.treads).toStrictEqual([
      tread(-637.5, [0, 280], 0),
      tread(-825, [280, 560], 250),
      tread(-1012.5, [560, RUN_MM], 530),
    ])
    expect(flightBlocks(flight)).toHaveLength(6)
  })

  it.each<[string, Partial<PorchCheekWalls>, [number, number][]]>([
    [
      'a sloped wall of no height from the deck to the lowest tread',
      { top: 'sloped', height: 0 },
      [
        [0, -450],
        [RUN_MM, -1012.5],
      ],
    ],
    [
      'a sloped wall as high as three risers flat at the deck height',
      { top: 'sloped', height: 562.5 },
      [
        [0, -450],
        [RUN_MM, -450],
      ],
    ],
    [
      'a sloped wall above the deck line down to the foot flat at the deck height',
      { top: 'sloped', height: 600 },
      [
        [0, -450],
        [RUN_MM, -450],
      ],
    ],
    [
      'a level wall at its height above the top tread',
      { top: 'level', height: 100 },
      [
        [0, -537.5],
        [RUN_MM, -537.5],
      ],
    ],
    [
      'a level wall no higher than the deck',
      { top: 'level', height: 200 },
      [
        [0, -450],
        [RUN_MM, -450],
      ],
    ],
  ])('draws %s', (_wall, changes, stations) => {
    const flight = flightOf(walled({ cheekWalls: { ...SLOPED, ...changes } }))

    expect(topLines(flight)).toStrictEqual(sampleLines(stations))
  })
})

describe('the thickness of cheek walls', () => {
  it.each([
    [200, 150],
    [100, 100],
  ])(
    'draws walls stored %s thick on steps 600 wide %s thick, a quarter at most',
    (thickness, drawn) => {
      const cheekWalls = { ...SLOPED, thickness }

      const flight = flightOf(walled({ width: 600, cheekWalls }))

      expect(cheekWallThickness({ width: 600 }, cheekWalls)).toBe(drawn)
      expect(
        flight.cheekWalls.map(({ startFace, endFace }) => [startFace[0]?.x, endFace[0]?.x]),
      ).toStrictEqual([
        [about(2700), about(2700 + drawn)],
        [about(3300 - drawn), about(3300)],
      ])
      expect(treadsAcross(flight)).toStrictEqual([about(2700 + drawn), about(3300 - drawn)])
    },
  )
})

describe('the flights that draw cheek walls', () => {
  it('include a masonry flight, whose treads have no slab', () => {
    const flight = flightOf(walled({ material: 'masonry' }))

    expect(flight.cheekWalls).toHaveLength(2)
    expect(flight.treads.map((tread) => Object.keys(tread))).toStrictEqual(
      Array(3).fill(['corners', 'top']),
    )
    expect(treadsAcross(flight)).toStrictEqual([about(2600), about(3400)])
  })

  it.each(['wood', 'invented-material'])(
    'leave out a %s flight, whose treads take the whole width though it stores walls',
    (material) => {
      const porch = walled({ material })

      const flight = flightOf(porch)

      expect(flight.cheekWalls).toStrictEqual([])
      expect(flight.treads).toStrictEqual(flightOf(unwalled(porch)).treads)
      expect(treadsAcross(flight)).toStrictEqual([about(2400), about(3600)])
    },
  )

  it('leave out a stone flight that stores no walls, and one with no tread', () => {
    expect(flightOf(unwalled(walled())).cheekWalls).toStrictEqual([])
    expect(flightOf(walled(), ONE_RISER_GRADE_MM).cheekWalls).toStrictEqual([])
  })
})

describe('the ground a walled flight covers', () => {
  it.each<[string, Porch]>([
    ['the west edge', walled({ edgeId: 'west', position: 1200 })],
    [
      'a slanted edge',
      walled(
        { edgeId: 'slanted', position: Math.hypot(1000, 3000) / 2 },
        {
          outline: [
            { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
            { id: 'slanted', start: { x: 4000, y: 0 }, kind: 'open' },
            { id: 'north', start: { x: 3000, y: 3000 }, kind: 'attached' },
            { id: 'west', start: { x: 0, y: 3000 }, kind: 'open' },
          ],
        },
      ),
    ],
  ])('is shared between the walls and the treads on %s', (_edge, porch) => {
    const { cheekWalls, treads } = flightOf(porch)

    const walls = cheekWalls.map(({ footprint }) => polygonArea(footprint))
    expect(walls).toStrictEqual(Array(2).fill(expect.closeTo(WALL_AREA_MM2, 0)))
    const covered = [...walls, ...treads.map(({ corners }) => polygonArea(corners))]
    expect(covered.reduce((sum, area) => sum + area, 0)).toBeCloseTo(FLIGHT_AREA_MM2, 0)
    for (const { startFace, endFace } of cheekWalls) {
      expect(
        startFace.map((point, index) => {
          const other = endFace[index]
          return other && Math.hypot(other.x - point.x, other.y - point.y)
        }),
      ).toStrictEqual(Array(3).fill(about(200)))
      expect(endFace.map(({ height }) => height)).toStrictEqual(
        startFace.map(({ height }) => about(height)),
      )
    }
  })

  it('has the same foot and the same deck edge stations with walls as without', () => {
    const porch = walled()

    expect(flightFoot(flightOf(porch))).toStrictEqual(flightFoot(flightOf(unwalled(porch))))
    expect(porchEdgeStations(porch)).toStrictEqual(porchEdgeStations(unwalled(porch)))
  })
})

describe('the cheek walls that a flight takes when they are turned on', () => {
  it('are sloped, 200 high and 200 thick', () => {
    expect(DEFAULT_PORCH_CHEEK_WALLS).toStrictEqual({ top: 'sloped', height: 200, thickness: 200 })
  })
})
