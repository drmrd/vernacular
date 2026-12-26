import { describe, expect, it } from 'vitest'
import { polygonArea } from '../geometry/polygon'
import { LENGTH_TOLERANCE_MM } from '../geometry/tolerance'
import { flightBlocks } from '../index'
import type { PorchFlightBlock, PorchTreadSlab } from '../index'
import type { Porch, PorchSteps } from '../model/porch'
import type { Point } from '../model/types'
import { MAXIMUM_RISER_HEIGHT_MM } from './porch-dimensions'
import { porchLevels } from './porch-levels'
import { porchFlights, type PorchFlight, type PorchTread } from './porch-steps'
import { SAMPLE_PORCH_CONTEXT, sampleFlight, samplePorch } from './porch-samples-test-support'

const DECK_TOP_MM = -450
const GRADE_MM = SAMPLE_PORCH_CONTEXT.gradeElevation
const FLIGHT_POSITION_MM = 3000
const FLIGHT_FROM_X_MM = 2400
const FLIGHT_TO_X_MM = 3600
const SLAB_THICKNESS_MM = 75
const NOSING_MM = 30
const SHALLOW_TREAD_DEPTH_MM = 40
const DECIMAL_PLACES = -Math.log10(LENGTH_TOLERANCE_MM)

const about = (value: number): number => expect.closeTo(value, DECIMAL_PLACES)

/** A rectangle across the sample flight, between two distances out from the south edge. */
function outFromSouthEdge(near: number, far: number): Point[] {
  return [
    { x: about(FLIGHT_FROM_X_MM), y: about(-near) },
    { x: about(FLIGHT_FROM_X_MM), y: about(-far) },
    { x: about(FLIGHT_TO_X_MM), y: about(-far) },
    { x: about(FLIGHT_TO_X_MM), y: about(-near) },
  ]
}

function flightOf(porch: Porch, gradeElevation = GRADE_MM): PorchFlight {
  const context = { floor: SAMPLE_PORCH_CONTEXT.floor, gradeElevation }
  const [flight] = porchFlights(porch, porchLevels(porch, context))
  if (!flight) throw new Error('expected a flight')
  return flight
}

function sampleWith(changes: Partial<PorchSteps>): Porch {
  const flight = sampleFlight('front-steps', 'south', FLIGHT_POSITION_MM)
  return samplePorch({ steps: [{ ...flight, ...changes }] })
}

const stoneSample = (changes: Partial<PorchSteps> = {}): Porch =>
  sampleWith({ material: 'stone', ...changes })

function slabOf(tread: PorchTread): PorchTreadSlab {
  if (!tread.slab) throw new Error('expected a slab on the tread')
  return tread.slab
}

/** Everything a flight derives that its material has no say in. */
function shapeOf({ riserCount, riserHeight, bottom, treads }: PorchFlight) {
  const outlines = treads.map(({ corners, top }) => ({ corners, top }))
  return { riserCount, riserHeight, bottom, treads: outlines }
}

function overlap(first: number[], second: number[]): number {
  return (
    Math.min(Math.max(...first), Math.max(...second)) -
    Math.max(Math.min(...first), Math.min(...second))
  )
}

/** Whether two blocks of a flight square to the plan axes fill some of the same space. */
function shareSpace(first: PorchFlightBlock, second: PorchFlightBlock): boolean {
  const extents = ({ footprint, bottom, top }: PorchFlightBlock) => [
    footprint.map(({ x }) => x),
    footprint.map(({ y }) => y),
    [bottom, top],
  ]
  const others = extents(second)
  return extents(first).every(
    (extent, axis) => overlap(extent, others[axis] ?? []) > LENGTH_TOLERANCE_MM,
  )
}

describe('the treads of a stone flight of porch steps', () => {
  it('lays each tread of the sample flight as a slab with a nosing over a base', () => {
    const { treads } = flightOf(stoneSample())

    expect(treads.map((tread) => tread.slab)).toStrictEqual([
      { corners: outFromSouthEdge(0, 280), bottom: about(-712.5), base: outFromSouthEdge(0, 250) },
      {
        corners: outFromSouthEdge(250, 560),
        bottom: about(-900),
        base: outFromSouthEdge(250, 530),
      },
      {
        corners: outFromSouthEdge(530, 840),
        bottom: about(-1087.5),
        base: outFromSouthEdge(530, 810),
      },
    ])
  })

  it('keeps the risers, the tread corners, and the tread tops of a wood flight', () => {
    const stone = flightOf(stoneSample())

    expect(shapeOf(stone)).toStrictEqual(shapeOf(flightOf(sampleWith({ material: 'wood' }))))
  })

  it.each(['wood', 'masonry', 'invented-material'])(
    'gives no tread of a %s flight a slab',
    (material) => {
      const { treads } = flightOf(sampleWith({ material }))

      expect(treads.map((tread) => Object.keys(tread))).toStrictEqual(
        Array(3).fill(['corners', 'top']),
      )
    },
  )

  it.each<[string, Porch]>([
    ['the west edge', stoneSample({ edgeId: 'west', position: 1200 })],
    [
      'a slanted edge',
      {
        ...stoneSample({ edgeId: 'slanted', position: Math.hypot(1000, 3000) / 2 }),
        outline: [
          { id: 'south', start: { x: 0, y: 0 }, kind: 'open' },
          { id: 'slanted', start: { x: 4000, y: 0 }, kind: 'open' },
          { id: 'north', start: { x: 3000, y: 3000 }, kind: 'attached' },
          { id: 'west', start: { x: 0, y: 3000 }, kind: 'open' },
        ],
      },
    ],
  ])('lays slabs and bases out from %s, counterclockwise', (_edge, porch) => {
    const { treads } = flightOf(porch)

    expect(treads).toHaveLength(3)
    treads.forEach((tread) => {
      const { corners, base } = slabOf(tread)
      expect(polygonArea(corners)).toBeGreaterThan(0)
      expect(polygonArea(base)).toBeGreaterThan(0)
      for (const far of [1, 2]) {
        const outer = tread.corners[far] ?? { x: Number.NaN, y: Number.NaN }
        expect(corners[far]).toStrictEqual({ x: about(outer.x), y: about(outer.y) })
        const behind = base[far] ?? outer
        expect(Math.hypot(outer.x - behind.x, outer.y - behind.y)).toBeCloseTo(
          NOSING_MM,
          DECIMAL_PLACES,
        )
      }
    })
  })

  it('takes a nosing of half the depth on treads shallower than two nosings', () => {
    const { treads } = flightOf(stoneSample({ treadDepth: SHALLOW_TREAD_DEPTH_MM }))

    expect(treads.map(slabOf).map(({ corners, base }) => ({ corners, base }))).toStrictEqual([
      { corners: outFromSouthEdge(0, 40), base: outFromSouthEdge(0, 20) },
      { corners: outFromSouthEdge(20, 80), base: outFromSouthEdge(20, 60) },
      { corners: outFromSouthEdge(60, 120), base: outFromSouthEdge(60, 100) },
    ])
  })

  it('leaves some base under the slab of the lowest flight that has a tread', () => {
    const grade = DECK_TOP_MM - (MAXIMUM_RISER_HEIGHT_MM + 1)

    const flight = flightOf(stoneSample(), grade)

    const [slab] = flight.treads.map(slabOf)
    expect(slab?.bottom).toBeCloseTo(-545.5 - SLAB_THICKNESS_MM, DECIMAL_PLACES)
    expect(slab?.bottom).toBeGreaterThan(flight.bottom)
  })
})

describe('flightBlocks', () => {
  it('gives no block for a stone flight of one riser, which has no tread', () => {
    const flight = flightOf(stoneSample(), DECK_TOP_MM - MAXIMUM_RISER_HEIGHT_MM)

    expect(flight.treads).toEqual([])
    expect(flightBlocks(flight)).toEqual([])
  })

  it('gives one block for each tread of a wood flight, from the grade to the tread top', () => {
    const flight = flightOf(samplePorch())

    expect(flightBlocks(flight)).toStrictEqual(
      flight.treads.map(({ corners, top }) => ({ footprint: corners, bottom: GRADE_MM, top })),
    )
    expect(flightBlocks(flight)).toHaveLength(3)
  })

  it('gives the slab and then the base of each stone tread, from the deck side out', () => {
    const block = ([near, far]: [number, number], bottom: number, top: number) => ({
      footprint: outFromSouthEdge(near, far),
      bottom: about(bottom),
      top: about(top),
    })

    expect(flightBlocks(flightOf(stoneSample()))).toStrictEqual([
      block([0, 280], -712.5, -637.5),
      block([0, 250], GRADE_MM, -712.5),
      block([250, 560], -900, -825),
      block([250, 530], GRADE_MM, -900),
      block([530, 840], -1087.5, -1012.5),
      block([530, 810], GRADE_MM, -1087.5),
    ])
  })

  it.each([280, SHALLOW_TREAD_DEPTH_MM])(
    'gives a stone flight of %s deep treads no two blocks that fill the same space',
    (treadDepth) => {
      const blocks = flightBlocks(flightOf(stoneSample({ treadDepth })))

      expect(blocks).toHaveLength(6)
      const sharing = blocks.flatMap((first, index) =>
        blocks.slice(index + 1).filter((second) => shareSpace(first, second)),
      )
      expect(sharing).toEqual([])
    },
  )
})
